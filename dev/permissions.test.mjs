import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'

// Exercise the form handler without a browser or an account token.
async function submit(destination, grant) {
  const calls = []
  const errors = []
  let prompt, component
  runInNewContext(readFileSync('dev/app.js', 'utf8'), {
    adminView() {},
    location: {origin: 'https://example.org'},
    Vue: {
      createApp(options) {
        component = options
        return {use() {}, config: {}, mount() {}}
      }
    },
    Quasar: {Notify: {create: e => errors.push(e.message)}},
    window: {
      autoforwardBridge: {
        followTheme() {},
        call: (...args) => calls.push(args),
        request(message) {
          prompt = message
          return {
            permissions: [
              {id: 'wallet.pay_invoice_background', approved: true, grant}
            ]
          }
        }
      }
    }
  })
  await component.methods.sendFormData.call({
    valid: true,
    formDialog: {data: {wallet: 'source', destination}},
    reload() {}
  })
  assert.equal(prompt.action, 'permissions.request')
  const [watch, spending] = prompt.permissions
  assert.equal(watch.id, 'wallet.payments.watch')
  assert.equal(spending.id, 'wallet.pay_invoice_background')
  assert.equal(spending.grant.walletId, 'source')
  return {policy: spending.grant.destinationPolicy, calls, errors}
}

const external = {
  enabled: true,
  wallet_id: 'source',
  destination_policy: 'external_allowed'
}

test('only an external rule requests external spending', async () => {
  const owned = await submit('target', external)
  assert.equal(owned.policy, 'own_wallets_only')
  assert.equal(owned.calls[0][2].destination, 'target')
  const remote = await submit('external', external)
  assert.equal(remote.policy, 'external_allowed')
  assert.equal(remote.calls[0][2].destination, 'external')
})

test('a reduced or unrelated grant cannot save an external rule', async () => {
  for (const grant of [
    {...external, destination_policy: 'own_wallets_only'},
    {...external, wallet_id: 'other'},
    {...external, enabled: false},
    undefined
  ]) {
    const result = await submit('external', grant)
    assert.equal(result.calls.length, 0)
    assert.match(result.errors[0], /Rule not saved/)
  }
})
