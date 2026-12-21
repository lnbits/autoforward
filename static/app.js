const adminView = (()=>{
const { createTextVNode: _createTextVNode, resolveComponent: _resolveComponent, withCtx: _withCtx, createVNode: _createVNode, createElementVNode: _createElementVNode, toDisplayString: _toDisplayString, openBlock: _openBlock, createElementBlock: _createElementBlock, createCommentVNode: _createCommentVNode, withModifiers: _withModifiers, renderList: _renderList, Fragment: _Fragment, createBlock: _createBlock, resolveDirective: _resolveDirective, withDirectives: _withDirectives } = Vue

const _hoisted_1 = { class: "row q-col-gutter-md" }
const _hoisted_2 = { class: "col-12 col-md-7 q-gutter-y-md" }
const _hoisted_3 = ["textContent"]
const _hoisted_4 = ["textContent"]
const _hoisted_5 = {
  key: 0,
  class: "block"
}
const _hoisted_6 = { class: "col-12 col-md-5 q-gutter-y-md" }
const _hoisted_7 = { class: "text-subtitle1 q-my-none" }
const _hoisted_8 = ["onClick"]
const _hoisted_9 = { class: "text-blue" }
const _hoisted_10 = { class: "text-caption q-mt-sm q-mb-none" }
const _hoisted_11 = ["onClick"]
const _hoisted_12 = { class: "q-gutter-md" }
const _hoisted_13 = {
  key: 0,
  class: "text-caption text-weight-bold",
  role: "alert"
}
const _hoisted_14 = {
  key: 1,
  class: "text-caption"
}
const _hoisted_15 = { class: "row q-mt-lg" }

return function render(_ctx, _cache) {
  const _component_q_btn = _resolveComponent("q-btn")
  const _component_q_card_section = _resolveComponent("q-card-section")
  const _component_q_card = _resolveComponent("q-card")
  const _component_q_th = _resolveComponent("q-th")
  const _component_q_tr = _resolveComponent("q-tr")
  const _component_q_td = _resolveComponent("q-td")
  const _component_q_table = _resolveComponent("q-table")
  const _component_q_separator = _resolveComponent("q-separator")
  const _component_q_expansion_item = _resolveComponent("q-expansion-item")
  const _component_q_item_label = _resolveComponent("q-item-label")
  const _component_q_item_section = _resolveComponent("q-item-section")
  const _component_q_item = _resolveComponent("q-item")
  const _component_q_list = _resolveComponent("q-list")
  const _component_q_select = _resolveComponent("q-select")
  const _component_q_input = _resolveComponent("q-input")
  const _component_q_dialog = _resolveComponent("q-dialog")
  const _directive_close_popup = _resolveDirective("close-popup")

  return (_openBlock(), _createElementBlock("div", _hoisted_1, [
    _createElementVNode("div", _hoisted_2, [
      _createVNode(_component_q_card, null, {
        default: _withCtx(() => [
          _createVNode(_component_q_card_section, null, {
            default: _withCtx(() => [
              _createVNode(_component_q_btn, {
                disable: _ctx.loading,
                unelevated: "",
                color: "primary",
                onClick: $event => (_ctx.formDialog.show = true)
              }, {
                default: _withCtx(() => [...(_cache[0] || (_cache[0] = [
                  _createTextVNode("New scrub link", -1 /* CACHED */)
                ]))]),
                _: 1 /* STABLE */
              }, 8 /* PROPS */, ["disable", "onClick"])
            ]),
            _: 1 /* STABLE */
          })
        ]),
        _: 1 /* STABLE */
      }),
      _createVNode(_component_q_card, null, {
        default: _withCtx(() => [
          _createVNode(_component_q_card_section, null, {
            default: _withCtx(() => [
              _cache[7] || (_cache[7] = _createElementVNode("div", { class: "row items-center no-wrap q-mb-md" }, [
                _createElementVNode("div", { class: "col" }, [
                  _createElementVNode("h5", { class: "text-subtitle1 q-my-none" }, "Scrub links")
                ])
              ], -1 /* CACHED */)),
              _createVNode(_component_q_table, {
                class: "scrub-links",
                dense: "",
                flat: "",
                rows: _ctx.payLinks,
                "row-key": "id",
                loading: _ctx.loading,
                pagination: _ctx.payLinksTable.pagination,
                "onUpdate:pagination": $event => ((_ctx.payLinksTable.pagination) = $event)
              }, {
                header: _withCtx((props) => [
                  _createVNode(_component_q_tr, {
                    props: props,
                    style: {"text-align":"left"}
                  }, {
                    default: _withCtx(() => [
                      _createVNode(_component_q_th, null, {
                        default: _withCtx(() => [...(_cache[1] || (_cache[1] = [
                          _createTextVNode("Wallet", -1 /* CACHED */)
                        ]))]),
                        _: 1 /* STABLE */
                      }),
                      _createVNode(_component_q_th, null, {
                        default: _withCtx(() => [...(_cache[2] || (_cache[2] = [
                          _createTextVNode("Description", -1 /* CACHED */)
                        ]))]),
                        _: 1 /* STABLE */
                      }),
                      _createVNode(_component_q_th, null, {
                        default: _withCtx(() => [...(_cache[3] || (_cache[3] = [
                          _createTextVNode("LNURLPay/Address", -1 /* CACHED */)
                        ]))]),
                        _: 1 /* STABLE */
                      }),
                      _createVNode(_component_q_th, { "auto-width": "" })
                    ]),
                    _: 1 /* STABLE */
                  }, 8 /* PROPS */, ["props"])
                ]),
                body: _withCtx((props) => [
                  _createVNode(_component_q_tr, { props: props }, {
                    default: _withCtx(() => [
                      _createVNode(_component_q_td, null, {
                        default: _withCtx(() => [
                          _cache[4] || (_cache[4] = _createElementVNode("strong", { class: "block lt-sm" }, "Wallet", -1 /* CACHED */)),
                          _createElementVNode("span", {
                            textContent: _toDisplayString(props.row.wallet)
                          }, null, 8 /* PROPS */, _hoisted_3)
                        ]),
                        _: 2 /* DYNAMIC */
                      }, 1024 /* DYNAMIC_SLOTS */),
                      _createVNode(_component_q_td, null, {
                        default: _withCtx(() => [
                          _cache[5] || (_cache[5] = _createElementVNode("strong", { class: "block lt-sm" }, "Description", -1 /* CACHED */)),
                          _createElementVNode("span", {
                            textContent: _toDisplayString(props.row.description)
                          }, null, 8 /* PROPS */, _hoisted_4)
                        ]),
                        _: 2 /* DYNAMIC */
                      }, 1024 /* DYNAMIC_SLOTS */),
                      _createVNode(_component_q_td, null, {
                        default: _withCtx(() => [
                          _cache[6] || (_cache[6] = _createElementVNode("strong", { class: "block lt-sm" }, "LNURLPay/Address", -1 /* CACHED */)),
                          _createTextVNode(" " + _toDisplayString(props.row.payoraddress) + " ", 1 /* TEXT */),
                          (props.row.destination === 'external')
                            ? (_openBlock(), _createElementBlock("strong", _hoisted_5, " External payments allowed "))
                            : _createCommentVNode("v-if", true)
                        ]),
                        _: 2 /* DYNAMIC */
                      }, 1024 /* DYNAMIC_SLOTS */),
                      _createVNode(_component_q_td, { "auto-width": "" }, {
                        default: _withCtx(() => [
                          _createVNode(_component_q_btn, {
                            flat: "",
                            dense: "",
                            size: "xs",
                            onClick: $event => (_ctx.openUpdateDialog(props.row.id)),
                            "aria-label": "Edit rule",
                            icon: "edit",
                            color: "light-blue"
                          }, null, 8 /* PROPS */, ["onClick"]),
                          _createVNode(_component_q_btn, {
                            flat: "",
                            dense: "",
                            size: "xs",
                            onClick: $event => (_ctx.deleteScrubLink(props.row.id)),
                            "aria-label": "Delete rule",
                            icon: "cancel",
                            color: "pink"
                          }, null, 8 /* PROPS */, ["onClick"])
                        ]),
                        _: 2 /* DYNAMIC */
                      }, 1024 /* DYNAMIC_SLOTS */)
                    ]),
                    _: 2 /* DYNAMIC */
                  }, 1032 /* PROPS, DYNAMIC_SLOTS */, ["props"])
                ]),
                _: 1 /* STABLE */
              }, 8 /* PROPS */, ["rows", "loading", "pagination", "onUpdate:pagination"])
            ]),
            _: 1 /* STABLE */
          })
        ]),
        _: 1 /* STABLE */
      })
    ]),
    _createElementVNode("div", _hoisted_6, [
      _createVNode(_component_q_card, null, {
        default: _withCtx(() => [
          _createVNode(_component_q_card_section, null, {
            default: _withCtx(() => [
              _createElementVNode("h6", _hoisted_7, _toDisplayString(_ctx.siteTitle) + " Scrub extension", 1 /* TEXT */),
              _createElementVNode("p", null, [
                _cache[8] || (_cache[8] = _createTextVNode(" Automatically forward funds (Scrub) that get paid to the LNbits wallet, to an LNURLpay or Lightning Address. ", -1 /* CACHED */)),
                _cache[9] || (_cache[9] = _createElementVNode("br", null, null, -1 /* CACHED */)),
                _cache[10] || (_cache[10] = _createTextVNode(" More info in Scrub's ", -1 /* CACHED */)),
                _createElementVNode("a", {
                  class: "text-secondary",
                  href: "https://github.com/lnbits/scrub/blob/main/README.md#scrub",
                  onClick: _withModifiers(_ctx.openLink, ["prevent"])
                }, "readme", 8 /* PROPS */, _hoisted_8),
                _cache[11] || (_cache[11] = _createTextVNode(". ", -1 /* CACHED */))
              ]),
              _cache[12] || (_cache[12] = _createElementVNode("p", { style: {"font-size":"90%"} }, [
                _createElementVNode("strong", null, "Fees"),
                _createTextVNode(" reduce the forwarded amount when your wallet has too little extra balance to cover them. ")
              ], -1 /* CACHED */))
            ]),
            _: 1 /* STABLE */
          }),
          _createVNode(_component_q_card_section, { class: "q-pa-none" }, {
            default: _withCtx(() => [
              _createVNode(_component_q_separator),
              _createVNode(_component_q_list, null, {
                default: _withCtx(() => [
                  _createVNode(_component_q_expansion_item, {
                    group: "extras",
                    icon: "swap_vertical_circle",
                    label: "API info",
                    "content-inset-level": 0.5
                  }, {
                    default: _withCtx(() => [
                      (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(_ctx.apiDocs, (doc) => {
                        return (_openBlock(), _createBlock(_component_q_expansion_item, {
                          group: "api",
                          dense: "",
                          "expand-separator": "",
                          key: doc.title,
                          label: doc.title
                        }, {
                          default: _withCtx(() => [
                            _createVNode(_component_q_card, null, {
                              default: _withCtx(() => [
                                _createVNode(_component_q_card_section, null, {
                                  default: _withCtx(() => [
                                    _createElementVNode("code", null, [
                                      _createElementVNode("span", _hoisted_9, _toDisplayString(doc.method), 1 /* TEXT */),
                                      _createTextVNode(" " + _toDisplayString(doc.url), 1 /* TEXT */)
                                    ]),
                                    _cache[14] || (_cache[14] = _createElementVNode("h5", { class: "text-caption q-mt-sm q-mb-none" }, "Headers", -1 /* CACHED */)),
                                    _cache[15] || (_cache[15] = _createElementVNode("code", null, "Authorization: Bearer <token>", -1 /* CACHED */)),
                                    (doc.payload)
                                      ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                                          _cache[13] || (_cache[13] = _createElementVNode("h5", { class: "text-caption q-mt-sm q-mb-none" }, " Body (application/json) ", -1 /* CACHED */)),
                                          _createElementVNode("code", null, _toDisplayString(doc.payload), 1 /* TEXT */)
                                        ], 64 /* STABLE_FRAGMENT */))
                                      : _createCommentVNode("v-if", true),
                                    _createElementVNode("h5", _hoisted_10, " Returns " + _toDisplayString(doc.status) + " (application/json) ", 1 /* TEXT */),
                                    _createElementVNode("code", null, _toDisplayString(doc.response), 1 /* TEXT */),
                                    _cache[16] || (_cache[16] = _createElementVNode("h5", { class: "text-caption q-mt-sm q-mb-none" }, "Curl example", -1 /* CACHED */)),
                                    _createElementVNode("code", null, _toDisplayString(doc.example), 1 /* TEXT */)
                                  ]),
                                  _: 2 /* DYNAMIC */
                                }, 1024 /* DYNAMIC_SLOTS */)
                              ]),
                              _: 2 /* DYNAMIC */
                            }, 1024 /* DYNAMIC_SLOTS */)
                          ]),
                          _: 2 /* DYNAMIC */
                        }, 1032 /* PROPS, DYNAMIC_SLOTS */, ["label"]))
                      }), 128 /* KEYED_FRAGMENT */))
                    ]),
                    _: 1 /* STABLE */
                  }),
                  _createVNode(_component_q_separator),
                  _createVNode(_component_q_expansion_item, {
                    group: "extras",
                    icon: "info",
                    label: "Powered by LNURL"
                  }, {
                    default: _withCtx(() => [
                      _createVNode(_component_q_card, null, {
                        default: _withCtx(() => [
                          _createVNode(_component_q_card_section, null, {
                            default: _withCtx(() => [
                              _cache[19] || (_cache[19] = _createElementVNode("p", null, [
                                _createElementVNode("b", null, "Use LNURL over HTTPS or Tor."),
                                _createElementVNode("br"),
                                _createTextVNode(" LNURL is a range of lightning-network standards that allow us to use lightning-network differently. An LNURL-pay is a link that wallets use to fetch an invoice from a server on-demand. The link or QR code is fixed, but each time it is read by a compatible wallet a new QR code is issued by the service. It can be used to activate machines without them having to maintain an electronic screen to generate and show invoices locally, or to sell any predefined good or service automatically. ")
                              ], -1 /* CACHED */)),
                              _cache[20] || (_cache[20] = _createElementVNode("p", null, " Exploring LNURL and finding use cases, is really helping inform lightning protocol development, rather than the protocol dictating how lightning-network should be engaged with. ", -1 /* CACHED */)),
                              _createElementVNode("small", null, [
                                _cache[17] || (_cache[17] = _createTextVNode("Check ", -1 /* CACHED */)),
                                _createElementVNode("a", {
                                  class: "text-secondary",
                                  href: "https://github.com/fiatjaf/awesome-lnurl",
                                  onClick: _withModifiers(_ctx.openLink, ["prevent"])
                                }, "Awesome LNURL", 8 /* PROPS */, _hoisted_11),
                                _cache[18] || (_cache[18] = _createTextVNode(" for further information.", -1 /* CACHED */))
                              ])
                            ]),
                            _: 1 /* STABLE */
                          })
                        ]),
                        _: 1 /* STABLE */
                      })
                    ]),
                    _: 1 /* STABLE */
                  }),
                  _createVNode(_component_q_separator),
                  _createVNode(_component_q_expansion_item, {
                    group: "extras",
                    icon: "history",
                    label: "Transfers",
                    onBeforeShow: _ctx.loadHistory
                  }, {
                    default: _withCtx(() => [
                      (_ctx.history.length)
                        ? (_openBlock(), _createBlock(_component_q_list, { key: 0 }, {
                            default: _withCtx(() => [
                              (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(_ctx.history, (row, n) => {
                                return (_openBlock(), _createBlock(_component_q_item, { key: n }, {
                                  default: _withCtx(() => [
                                    _createVNode(_component_q_item_section, null, {
                                      default: _withCtx(() => [
                                        _createVNode(_component_q_item_label, null, {
                                          default: _withCtx(() => [
                                            _createTextVNode(_toDisplayString(row.sats) + " sats · " + _toDisplayString(row.state), 1 /* TEXT */)
                                          ]),
                                          _: 2 /* DYNAMIC */
                                        }, 1024 /* DYNAMIC_SLOTS */),
                                        _createVNode(_component_q_item_label, { caption: "" }, {
                                          default: _withCtx(() => [
                                            _createTextVNode(_toDisplayString(row.wallet), 1 /* TEXT */)
                                          ]),
                                          _: 2 /* DYNAMIC */
                                        }, 1024 /* DYNAMIC_SLOTS */)
                                      ]),
                                      _: 2 /* DYNAMIC */
                                    }, 1024 /* DYNAMIC_SLOTS */)
                                  ]),
                                  _: 2 /* DYNAMIC */
                                }, 1024 /* DYNAMIC_SLOTS */))
                              }), 128 /* KEYED_FRAGMENT */))
                            ]),
                            _: 1 /* STABLE */
                          }))
                        : (_openBlock(), _createBlock(_component_q_item, { key: 1 }, {
                            default: _withCtx(() => [...(_cache[21] || (_cache[21] = [
                              _createTextVNode("No transfers yet", -1 /* CACHED */)
                            ]))]),
                            _: 1 /* STABLE */
                          }))
                    ]),
                    _: 1 /* STABLE */
                  }, 8 /* PROPS */, ["onBeforeShow"])
                ]),
                _: 1 /* STABLE */
              })
            ]),
            _: 1 /* STABLE */
          })
        ]),
        _: 1 /* STABLE */
      })
    ]),
    _createVNode(_component_q_dialog, {
      modelValue: _ctx.formDialog.show,
      "onUpdate:modelValue": $event => ((_ctx.formDialog.show) = $event),
      onHide: _ctx.closeFormDialog
    }, {
      default: _withCtx(() => [
        _createVNode(_component_q_card, { class: "q-pa-lg q-pt-xl lnbits__dialog-card" }, {
          default: _withCtx(() => [
            _createElementVNode("div", _hoisted_12, [
              _createVNode(_component_q_select, {
                filled: "",
                dense: "",
                "map-options": "",
                "emit-value": "",
                disable: !!_ctx.formDialog.data.id,
                modelValue: _ctx.formDialog.data.wallet,
                "onUpdate:modelValue": $event => ((_ctx.formDialog.data.wallet) = $event),
                options: _ctx.wallets,
                label: "Wallet *"
              }, null, 8 /* PROPS */, ["disable", "modelValue", "onUpdate:modelValue", "options"]),
              _createVNode(_component_q_input, {
                filled: "",
                dense: "",
                modelValue: _ctx.formDialog.data.description,
                "onUpdate:modelValue": $event => ((_ctx.formDialog.data.description) = $event),
                modelModifiers: { trim: true },
                type: "text",
                label: "Description *",
                maxlength: "512"
              }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue"]),
              _createVNode(_component_q_input, {
                filled: "",
                dense: "",
                modelValue: _ctx.formDialog.data.payoraddress,
                "onUpdate:modelValue": $event => ((_ctx.formDialog.data.payoraddress) = $event),
                modelModifiers: { trim: true },
                type: "text",
                label: "LNURLPay or LNAdress *",
                maxlength: "2048"
              }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue"]),
              (_ctx.formDialog.data.wallet)
                ? (_openBlock(), _createElementBlock(_Fragment, { key: 0 }, [
                    _createVNode(_component_q_select, {
                      filled: "",
                      dense: "",
                      "emit-value": "",
                      "map-options": "",
                      modelValue: _ctx.formDialog.data.destination,
                      "onUpdate:modelValue": $event => ((_ctx.formDialog.data.destination) = $event),
                      options: _ctx.recipients,
                      label: "Destination policy *"
                    }, null, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue", "options"]),
                    (_ctx.formDialog.data.destination === 'external')
                      ? (_openBlock(), _createElementBlock("p", _hoisted_13, " This address can receive money outside your account. Verify the destination and set a per-payment limit. Do not route funds back through other forwarding services or LNbits instances. "))
                      : (_openBlock(), _createElementBlock("p", _hoisted_14, " Choose a wallet to require its invoice, or allow the address to receive external payments. "))
                  ], 64 /* STABLE_FRAGMENT */))
                : _createCommentVNode("v-if", true),
              _createElementVNode("div", _hoisted_15, [
                (_ctx.formDialog.data.id)
                  ? (_openBlock(), _createBlock(_component_q_btn, {
                      key: 0,
                      disable: !_ctx.valid,
                      loading: _ctx.saving,
                      unelevated: "",
                      color: "primary",
                      type: "button",
                      onClick: _ctx.sendFormData
                    }, {
                      default: _withCtx(() => [...(_cache[22] || (_cache[22] = [
                        _createTextVNode("Update pay link", -1 /* CACHED */)
                      ]))]),
                      _: 1 /* STABLE */
                    }, 8 /* PROPS */, ["disable", "loading", "onClick"]))
                  : (_openBlock(), _createBlock(_component_q_btn, {
                      key: 1,
                      unelevated: "",
                      color: "primary",
                      disable: !_ctx.valid,
                      loading: _ctx.saving,
                      type: "button",
                      onClick: _ctx.sendFormData
                    }, {
                      default: _withCtx(() => [...(_cache[23] || (_cache[23] = [
                        _createTextVNode("Create pay link", -1 /* CACHED */)
                      ]))]),
                      _: 1 /* STABLE */
                    }, 8 /* PROPS */, ["disable", "loading", "onClick"])),
                _withDirectives((_openBlock(), _createBlock(_component_q_btn, {
                  flat: "",
                  color: "grey",
                  class: "q-ml-auto"
                }, {
                  default: _withCtx(() => [...(_cache[24] || (_cache[24] = [
                    _createTextVNode("Cancel", -1 /* CACHED */)
                  ]))]),
                  _: 1 /* STABLE */
                })), [
                  [_directive_close_popup]
                ])
              ])
            ])
          ]),
          _: 1 /* STABLE */
        })
      ]),
      _: 1 /* STABLE */
    }, 8 /* PROPS */, ["modelValue", "onUpdate:modelValue", "onHide"])
  ]))
}
})()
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
