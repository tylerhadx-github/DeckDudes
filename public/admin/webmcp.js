/**
 * BYO-AI tools for Decap CMS. Editors still review and click Save.
 */
;(function () {
  var SITE = {
    name: 'The Deck Dudes',
    brandVoice:
      'Plain Bismarck deck-builder voice. Practical, local, and specific. No invented prices, warranties, or project counts.',
    posts: {
      enabled: true,
      id: 'journal',
      label: 'Journal',
      kinds: ['blog', 'news', 'journal'],
      titleField: 'Title',
      bodyField: 'Body',
    },
  }

  function mcpText(text) {
    return { content: [{ type: 'text', text: String(text) }] }
  }

  function go(hash) {
    if (location.hash === hash) {
      location.hash = '#/'
      setTimeout(function () {
        location.hash = hash
      }, 30)
    } else {
      location.hash = hash
    }
    return hash
  }

  function wait(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms)
    })
  }

  function fieldControls() {
    var root =
      document.querySelector('[class*="ControlPane"], [class*="EntryEditor"], [class*="EditorContainer"]') ||
      document.body
    var nodes = root.querySelectorAll(
      'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]',
    )
    var items = []
    nodes.forEach(function (el, index) {
      if (el.closest('[data-webmcp-widget]')) return
      var label = ''
      if (el.id) {
        var forLabel = document.querySelector('label[for="' + el.id + '"]')
        if (forLabel) label = forLabel.textContent.trim()
      }
      if (!label) {
        var block = el.closest('[class*="ControlContainer"], [class*="control"], div')
        var near = block && block.querySelector('label, [class*="ControlLabel"], [class*="label"]')
        if (near) label = near.textContent.trim()
      }
      if (!label) label = el.getAttribute('name') || el.getAttribute('placeholder') || 'field_' + (index + 1)
      label = label.replace(/\s+/g, ' ').slice(0, 120)
      var value =
        el.getAttribute('contenteditable') === 'true' ? (el.innerText || '').trim() : String(el.value || '')
      items.push({
        index: index,
        label: label,
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute('type') || (el.getAttribute('contenteditable') === 'true' ? 'contenteditable' : 'text'),
        valuePreview: value.slice(0, 280),
        el: el,
      })
    })
    return items
  }

  function findField(fieldName) {
    var needle = String(fieldName || '')
      .trim()
      .toLowerCase()
    if (!needle) return null
    var fields = fieldControls()
    return (
      fields.find(function (f) {
        return f.label.toLowerCase() === needle
      }) ||
      fields.find(function (f) {
        return f.label.toLowerCase().indexOf(needle) !== -1
      }) ||
      null
    )
  }

  function setNativeValue(el, value) {
    var text = String(value == null ? '' : value)
    if (el.getAttribute('contenteditable') === 'true') {
      el.focus()
      el.innerText = text
      el.dispatchEvent(new InputEvent('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
      return
    }
    var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
    var desc = Object.getOwnPropertyDescriptor(proto, 'value')
    if (desc && desc.set) desc.set.call(el, text)
    else el.value = text
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }

  function clickSave() {
    var buttons = Array.prototype.slice.call(document.querySelectorAll('button'))
    var save = buttons.find(function (btn) {
      if (btn.closest('[data-webmcp-widget]')) return false
      var t = (btn.textContent || '').trim().toLowerCase()
      return t === 'save' || t.indexOf('save') === 0
    })
    if (!save) return false
    save.click()
    return true
  }

  function slugify(title) {
    return String(title || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80)
  }

  function openEntrySummary() {
    return {
      site: SITE.name,
      path: location.hash || location.pathname,
      fieldCount: fieldControls().length,
      fields: fieldControls().map(function (f) {
        return { index: f.index, label: f.label, tag: f.tag, type: f.type, valuePreview: f.valuePreview }
      }),
      brandVoice: SITE.brandVoice,
    }
  }

  function postHashes() {
    return {
      listHash: '#/collections/journal',
      newHash: '#/collections/journal/new',
      entryHash: function (slug) {
        return '#/collections/journal/entries/' + encodeURIComponent(slug)
      },
    }
  }

  async function createPost(args, actionName) {
    var posts = postHashes()
    go(posts.newHash)
    await wait(900)
    var applied = []
    ;[
      ['Title', args && args.title],
      ['Excerpt', args && args.excerpt],
      ['Date', args && args.date],
      ['Author', args && args.author],
    ].forEach(function (pair) {
      if (!pair[1]) return
      var field = findField(pair[0])
      if (field) {
        setNativeValue(field.el, pair[1])
        applied.push(field.label)
      }
    })
    if (args && args.body) {
      var bodyField =
        findField('Body') ||
        fieldControls().find(function (f) {
          return f.tag === 'textarea' || f.type === 'contenteditable'
        })
      if (bodyField) {
        setNativeValue(bodyField.el, args.body)
        applied.push(bodyField.label)
      }
    }
    return mcpText(
      JSON.stringify(
        {
          ok: true,
          action: actionName || 'create_post',
          opened: posts.newHash,
          appliedFields: applied,
          next: 'Review fields, then call save. Suggested slug: ' + slugify(args && args.title),
          summary: openEntrySummary(),
        },
        null,
        2,
      ),
    )
  }

  async function editPost(args, actionName) {
    var slug = String((args && args.slug) || '')
      .trim()
      .replace(/\.(md|markdown|json)$/i, '')
    if (!slug) return mcpText('slug is required')
    var hash = postHashes().entryHash(slug)
    go(hash)
    await wait(900)
    return mcpText(
      JSON.stringify(
        {
          ok: true,
          action: actionName || 'edit_post',
          opened: hash,
          next: 'Use read_open_entry, then set_field / set_body, then save.',
          summary: openEntrySummary(),
        },
        null,
        2,
      ),
    )
  }

  var postInputCreate = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      body: { type: 'string' },
      excerpt: { type: 'string' },
      date: { type: 'string' },
      author: { type: 'string' },
      kind: { type: 'string' },
    },
    additionalProperties: false,
  }

  var postInputEdit = {
    type: 'object',
    properties: {
      slug: { type: 'string' },
      kind: { type: 'string' },
    },
    required: ['slug'],
    additionalProperties: false,
  }

  var tools = [
    {
      name: 'list_collections',
      description: 'List Decap collections on The Deck Dudes: journal posts, project photos, page copy, and site settings.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async function () {
        return mcpText(
          JSON.stringify(
            {
              site: SITE.name,
              brandVoice: SITE.brandVoice,
              available: [
                { action: 'create_post / edit_post', collection: 'journal', note: 'Add or edit a journal post.' },
                { action: 'edit_projects', collection: 'projects', note: 'Add, replace, or reorder gallery photos.' },
                { action: 'edit_pages', collection: 'pages', note: 'Journal, projects, and pricing headings.' },
                { action: 'edit_settings', collection: 'settings', note: 'Phone, email, and social links.' },
              ],
            },
            null,
            2,
          ),
        )
      },
    },
    {
      name: 'create_post',
      description: 'Open a new journal post and optionally fill title, excerpt, date, author, and body. Does not Save.',
      inputSchema: postInputCreate,
      annotations: { readOnlyHint: false },
      execute: async function (args) {
        return createPost(args, 'create_post')
      },
    },
    {
      name: 'edit_post',
      description: 'Open an existing journal post by slug.',
      inputSchema: postInputEdit,
      annotations: { readOnlyHint: false },
      execute: async function (args) {
        return editPost(args, 'edit_post')
      },
    },
    {
      name: 'create_blog_post',
      description: 'Alias for create_post.',
      inputSchema: postInputCreate,
      annotations: { readOnlyHint: false },
      execute: async function (args) {
        return createPost(args, 'create_blog_post')
      },
    },
    {
      name: 'edit_blog_post',
      description: 'Alias for edit_post.',
      inputSchema: postInputEdit,
      annotations: { readOnlyHint: false },
      execute: async function (args) {
        return editPost(args, 'edit_blog_post')
      },
    },
    {
      name: 'edit_projects',
      description: 'Open the project photo gallery so a photo can be added or replaced.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: false },
      execute: async function () {
        var hash = '#/collections/projects/entries/projects'
        go(hash)
        await wait(900)
        return mcpText(JSON.stringify({ opened: hash, summary: openEntrySummary() }, null, 2))
      },
    },
    {
      name: 'edit_pages',
      description: 'Open journal, projects, and pricing page headings.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: false },
      execute: async function () {
        var hash = '#/collections/pages/entries/pages'
        go(hash)
        await wait(900)
        return mcpText(JSON.stringify({ opened: hash, summary: openEntrySummary() }, null, 2))
      },
    },
    {
      name: 'edit_settings',
      description: 'Open company contact settings.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: false },
      execute: async function () {
        var hash = '#/collections/settings/entries/site'
        go(hash)
        await wait(900)
        return mcpText(JSON.stringify({ opened: hash, summary: openEntrySummary() }, null, 2))
      },
    },
    {
      name: 'read_open_entry',
      description: 'Read labels and value previews from the currently open Decap editor.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async function () {
        return mcpText(JSON.stringify(openEntrySummary(), null, 2))
      },
    },
    {
      name: 'set_field',
      description: 'Set a field on the open Decap entry by label. Does not Save.',
      inputSchema: {
        type: 'object',
        properties: { field: { type: 'string' }, value: { type: 'string' } },
        required: ['field', 'value'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false },
      execute: async function (args) {
        var match = findField(args.field)
        if (!match) return mcpText('No field matched "' + args.field + '". Call read_open_entry first.')
        setNativeValue(match.el, args.value)
        return mcpText('Updated "' + match.label + '". Review, then save.')
      },
    },
    {
      name: 'set_body',
      description: 'Set the markdown body on the open journal post. Does not Save.',
      inputSchema: {
        type: 'object',
        properties: { value: { type: 'string' }, field: { type: 'string' } },
        required: ['value'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false },
      execute: async function (args) {
        var match = args.field ? findField(args.field) : findField('Body')
        if (!match) {
          var fields = fieldControls().filter(function (f) {
            return f.tag === 'textarea' || f.type === 'contenteditable'
          })
          match = fields[0] || null
        }
        if (!match) return mcpText('No body field found.')
        setNativeValue(match.el, args.value)
        return mcpText('Updated body field "' + match.label + '". Review, then save.')
      },
    },
    {
      name: 'save',
      description: 'Click Decap Save after a human has reviewed the entry.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: false, consequentialHint: true },
      execute: async function () {
        return mcpText(clickSave() ? 'Clicked Save. Confirm Decap shows Changes Saved.' : 'Save button not found.')
      },
    },
  ]

  function registerOnWebMcp(mcp) {
    tools.forEach(function (tool) {
      mcp.registerTool(tool.name, tool.description, tool.inputSchema, function (args) {
        try {
          var out = tool.execute(args || {})
          if (out && typeof out.then === 'function') {
            return out.catch(function (err) {
              return mcpText('Error: ' + (err && err.message ? err.message : String(err)))
            })
          }
          return out
        } catch (err) {
          return mcpText('Error: ' + (err && err.message ? err.message : String(err)))
        }
      })
    })
  }

  function registerOnDocumentModelContext() {
    if (typeof document.modelContext?.registerTool !== 'function') return
    tools.forEach(function (tool) {
      document.modelContext
        .registerTool({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
          annotations: tool.annotations || {},
          execute: async function (input) {
            var result = await tool.execute(input || {})
            var text =
              result && result.content && result.content[0] && result.content[0].text
                ? result.content[0].text
                : JSON.stringify(result)
            return { result: text }
          },
        })
        .catch(function (err) {
          console.warn('[decap-webmcp] modelContext register failed', tool.name, err)
        })
    })
  }

  function boot() {
    if (!window.WebMCP) {
      console.error('[decap-webmcp] Load /admin/webmcp-lib.js first.')
      return
    }
    var mcp = new window.WebMCP({
      color: '#1f4d3a',
      position: 'bottom-right',
      size: '36px',
      padding: '18px',
    })
    registerOnWebMcp(mcp)
    window.__decapWebMcp = mcp
    registerOnDocumentModelContext()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
