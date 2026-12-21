// Adapted from LNbits Scrub, copyright 2023 LNbits
const {call, request, followTheme} = window.autoforwardBridge
const error = e =>
  Quasar.Notify.create({
    type: 'negative',
    message: e.message || 'Request failed.'
  })
const apiDocs = [
  ['List scrubs', 'GET', 'links?all_wallets=true'],
  ['Get a scrub', 'GET', 'links/<id>'],
  ['Create a scrub', 'POST', 'links'],
  ['Update a scrub', 'PUT', 'links/<id>'],
  ['Delete a scrub', 'DELETE', 'links/<id>']
].map(([title, method, path]) => {
  const url = '/api/v1/ext/autoforward/' + path
  const payload = ['POST', 'PUT'].includes(method)
    ? JSON.stringify({
        wallet: '<wallet>',
        description: 'Example',
        payoraddress: 'user@example.org',
        destination: 'external'
      })
    : ''
  const example =
    'curl -X ' +
    method +
    ' "' +
    location.origin +
    url +
    '" -H "Authorization: Bearer <token>"' +
    (payload
      ? ' -H "Content-Type: application/json" -d \'' + payload + "'"
      : '')
  return {
    title,
    method,
    url,
    payload,
    example,
    status: method === 'POST' ? 201 : 200,
    response:
      method === 'DELETE'
        ? 'null'
        : path.includes('?')
          ? '[<scrub>, ...]'
          : '<scrub>'
  }
})

const admin = {
  render: adminView,
  data() {
    return {
      apiDocs,
      siteTitle: 'LNbits',
      wallets: [],
      payLinks: [],
      history: [],
      loading: true,
      saving: false,
      payLinksTable: {pagination: {rowsPerPage: 5}},
      formDialog: {show: false, data: {}}
    }
  },
  computed: {
    recipients() {
      return [
        ...this.wallets.filter(w => w.value !== this.formDialog.data.wallet),
        {label: 'External payments allowed', value: 'external'}
      ]
    },
    valid() {
      const d = this.formDialog.data
      return Boolean(
        d.wallet &&
        d.description &&
        d.payoraddress &&
        this.recipients.some(w => w.value === d.destination)
      )
    }
  },
  methods: {
    async reload() {
      this.loading = true
      try {
        this.wallets = await call('/wallets')
        const rows = []
        for (let offset = 0; offset < 100000; offset += 100) {
          const page = await call('/links?all_wallets=true&offset=' + offset)
          rows.push(...page)
          if (page.length < 100) break
        }
        this.payLinks = rows
      } catch (e) {
        error(e)
      } finally {
        this.loading = false
      }
    },
    async loadHistory() {
      try {
        this.history = await call('/activity')
      } catch (e) {
        error(e)
      }
    },
    openUpdateDialog(id) {
      this.formDialog = {
        show: true,
        data: {...this.payLinks.find(l => l.id === id)}
      }
    },
    closeFormDialog() {
      this.formDialog = {show: false, data: {}}
    },
    async openLink(event) {
      try {
        await request({
          action: 'navigation.open_new_tab',
          url: event.currentTarget.href
        })
      } catch (e) {
        error(e)
      }
    },
    async sendFormData() {
      if (!this.valid || this.saving) return
      this.saving = true
      const {id, ...form} = this.formDialog.data
      const grant = {walletId: form.wallet}
      try {
        const approval = await request({
          action: 'permissions.request',
          permissions: [
            {id: 'wallet.payments.watch', grant},
            {
              id: 'wallet.pay_invoice_background',
              grant: {
                ...grant,
                maxAmount: 1000,
                destinationPolicy:
                  form.destination === 'external'
                    ? 'external_allowed'
                    : 'own_wallets_only'
              }
            }
          ]
        })
        const spending = approval.permissions?.find(
          p => p.id === 'wallet.pay_invoice_background' && p.approved
        )?.grant
        if (
          spending?.wallet_id !== form.wallet ||
          !spending.enabled ||
          (form.destination === 'external' &&
            spending.destination_policy !== 'external_allowed')
        ) {
          throw new Error(
            'Rule not saved. Choose a destination covered by the wallet grant.'
          )
        }
        await call(id ? '/links/' + id : '/links', id ? 'PUT' : 'POST', form)
        this.formDialog.show = false
        await this.reload()
      } catch (e) {
        error(e)
      } finally {
        this.saving = false
      }
    },
    deleteScrubLink(id) {
      Quasar.Dialog.create({
        message: 'Are you sure you want to delete this pay link?',
        cancel: true
      }).onOk(async () => {
        try {
          await call('/links/' + id, 'DELETE')
          await this.reload()
        } catch (e) {
          error(e)
        }
      })
    }
  },
  created() {
    this.reload()
  }
}
async function start() {
  const app = Vue.createApp(admin)
  app.use(Quasar, {plugins: {Notify: Quasar.Notify, Dialog: Quasar.Dialog}})
  app.config.errorHandler = error
  await followTheme()
  app.mount('#autoforward')
}
start().catch(e => {
  document.querySelector('#autoforward').textContent = e.message
})
