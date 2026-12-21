import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'

const {BASE_URL: base, ADMIN_TOKEN: owner, LNBITS_CORE_PATH: core} = process.env
assert.ok(base.startsWith('http://127.0.0.1:'))
const endpoint = '/api/v1/ext/autoforward'
async function http(
  path,
  method = 'GET',
  body,
  token = owner,
  key = null,
  expected = 200
) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? {Authorization: 'Bearer ' + token} : {}),
      ...(key ? {'X-Api-Key': key} : {})
    },
    body: JSON.stringify(body)
  })
  const raw = await res.text()
  assert.ok(
    expected === 200 ? res.ok : res.status === expected,
    method + ' ' + path + ' ' + res.status
  )
  return raw ? JSON.parse(raw) : null
}
const call = (path, method, body, token, expected) =>
  http(endpoint + path, method, body, token, null, expected)
const password = randomUUID()
await http('/users/api/v1/user', 'POST', {
  username: 'visitor',
  password,
  password_repeat: password
})
const {access_token: visitor} = await http(
  '/api/v1/auth',
  'POST',
  {username: 'visitor', password},
  null
)
await http('/api/v1/extension/autoforward/enable', 'PUT', undefined, visitor)
const merchant = (await http('/api/v1/auth')).wallets[0]
const wallet = merchant.id
const receiving = await http('/api/v1/wallet', 'POST', {name: 'Receiver'})
const params = {
  wallet,
  description: 'Rent',
  payoraddress: 'receive@example.org',
  destination: receiving.id
}
await call('/links', 'POST', params, visitor, 403)
await call('/links', 'POST', {...params, destination: wallet}, owner, 400)
await call(
  '/links',
  'POST',
  {...params, payoraddress: 'http://127.0.0.1'},
  owner,
  400
)
const original = Boolean(process.env.SCRUB_SOURCE)
let legacyLink
if (original) {
  legacyLink = await http(
    '/scrub/api/v1/links',
    'POST',
    params,
    null,
    merchant.adminkey
  )
}
const {chromium} = createRequire(core + '/package.json')('playwright')
const browser = await chromium.launch()
try {
  for (const [width, height] of [
    [1440, 960],
    [390, 844]
  ]) {
    for (const dark of [false, true]) {
      for (const legacy of original ? [true, false] : [false]) {
        const context = await browser.newContext({
          viewport: {width, height},
          timezoneId: 'UTC'
        })
        const page = await context.newPage()
        page.setDefaultTimeout(15000)
        const errors = []
        page.on('pageerror', e => errors.push(e.name))
        page.on('console', m => {
          if (m.type() === 'error' || /content security policy/i.test(m.text()))
            errors.push(m.text().slice(0, 90))
        })
        await page.addInitScript(() => {
          if (window === window.top && location.protocol === 'http:')
            localStorage.setItem('lnbits.disclaimerShown', 'true')
        })
        await context.addCookies([
          {name: 'cookie_access_token', value: owner, url: base},
          {name: 'is_lnbits_user_authorized', value: 'true', url: base}
        ])
        const name = [
          legacy ? 'original' : 'autoforward',
          width,
          dark ? 'dark' : 'light'
        ].join('-')
        const snap = async suffix => {
          await page.waitForTimeout(500)
          await page.screenshot({path: 'dist/' + name + '-' + suffix + '.png'})
        }
        const ui = legacy
          ? page
          : page.frameLocator('iframe.wasm-extension-frame')
        const button = (name, target = ui) =>
          target.getByRole('button', {name, exact: true})
        const populate = async () => {
          await ui.locator('.q-select').first().click()
          await ui.getByText(merchant.name, {exact: true}).click()
          // Both menus list Receiver until the source wallet popup leaves the DOM.
          await ui.locator('.q-menu').waitFor({state: 'detached'})
          await ui.locator('input[type="text"]').nth(0).fill(params.description)
          await ui
            .locator('input[type="text"]')
            .nth(1)
            .fill(params.payoraddress)
          await ui.locator('.q-select').last().click()
          await ui.getByText('Receiver', {exact: true}).click()
        }
        try {
          await page.goto(
            base + (legacy ? '/scrub/' : '/ext/autoforward') + '?dark=' + dark
          )
          await ui
            .locator(dark ? 'body.body--dark' : 'body.body--light')
            .waitFor()
          await button('New scrub link').waitFor()
          if (!legacy && width === 1440 && !dark) {
            await button('New scrub link').click()
            await populate()
            await button('Create pay link').click()
            await page
              .getByText('Watch wallet payments', {exact: true})
              .waitFor()
            await button('Allow', page).click()
            await page.getByText('Background payments', {exact: true}).waitFor()
            await button(
              'Allow',
              page.locator('.q-dialog').filter({hasText: 'Background payments'})
            ).click()
          }
          await ui.getByText('Rent', {exact: true}).waitFor()
          await snap('links')
          await button('New scrub link').click()
          await ui.getByText('LNURLPay or LNAdress *', {exact: true}).waitFor()
          await snap('form')
          await button('Cancel', ui.locator('.q-dialog')).click()
          await ui.locator('.q-dialog').waitFor({state: 'detached'})
          await ui.getByText('API info', {exact: true}).click()
          await ui.getByText('Create a scrub', {exact: true}).click()
          await ui
            .getByRole('heading', {name: 'Curl example', exact: true})
            .waitFor()
          if (!legacy && width === 390 && dark) {
            await button('Edit rule').click()
            await ui.locator('input[type="text"]').first().fill('Edited')
            await button('Update pay link').click()
            await ui.getByText('Edited', {exact: true}).waitFor()
            await ui.locator('.q-dialog').waitFor({state: 'detached'})
            await button('Delete rule').click()
            await button('OK', ui.locator('.q-dialog')).click()
            await ui
              .getByText('Edited', {exact: true})
              .waitFor({state: 'hidden'})
          }
          if (!legacy) assert.deepEqual(errors, [])
          console.log('Verified', name)
        } catch (error) {
          console.error(
            'Failed',
            name,
            errors,
            legacy
              ? 'legacy'
              : await ui.locator('.q-menu,.q-notification').allTextContents()
          )
          throw error
        } finally {
          await context.close()
        }
      }
    }
  }
} finally {
  await browser.close()
}
if (original)
  await http(
    '/scrub/api/v1/links/' + legacyLink.id,
    'DELETE',
    undefined,
    null,
    merchant.adminkey
  )
assert.deepEqual(await call('/links'), [])
const writes = await Promise.allSettled([
  call('/links', 'POST', params),
  call('/links', 'POST', params)
])
assert.equal(writes.filter(r => r.status === 'fulfilled').length, 1)
const link = writes.find(r => r.status === 'fulfilled').value
assert.deepEqual(await call('/links?wallet=' + wallet), [link])
assert.deepEqual(await call('/links?wallet=' + receiving.id), [])
assert.deepEqual(
  await call('/links?all_wallets=true', 'GET', undefined, visitor),
  []
)
for (const method of ['GET', 'PUT', 'DELETE'])
  await call(
    '/links/' + link.id,
    method,
    method === 'PUT' ? params : undefined,
    visitor,
    404
  )
await call(
  '/links/' + link.id,
  'PUT',
  {...params, wallet: receiving.id, destination: wallet},
  owner,
  403
)
assert.deepEqual(await call('/links/' + link.id), link)
const unauth = await fetch(base + endpoint + '/links')
assert.ok([401, 403].includes(unauth.status))
console.log('Verified concurrent writes and wallet isolation.')
