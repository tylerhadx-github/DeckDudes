;(function () {
  if (!window.CMS || typeof createClass !== 'function' || typeof h !== 'function') return

  function field(entry, path) {
    var value = entry.getIn(['data'].concat(path))
    return value == null ? '' : value
  }

  function list(entry, name) {
    var value = entry.getIn(['data', name])
    if (!value) return []
    return value.toJS ? value.toJS() : value
  }

  var JournalPreview = createClass({
    render: function () {
      var entry = this.props.entry
      var cover = field(entry, ['cover'])
      return h(
        'article',
        { style: { fontFamily: 'Georgia, serif', padding: '24px', maxWidth: '720px' } },
        cover ? h('img', { src: cover, alt: '', style: { width: '100%', borderRadius: '12px' } }) : null,
        h('p', { style: { letterSpacing: '0.08em', textTransform: 'uppercase' } }, field(entry, ['author']) + ' · ' + field(entry, ['date'])),
        h('h1', null, field(entry, ['title'])),
        h('p', null, field(entry, ['excerpt'])),
        h('div', null, this.props.widgetFor('body')),
      )
    },
  })

  var ProjectsPreview = createClass({
    render: function () {
      var items = list(this.props.entry, 'items')
      return h(
        'div',
        { style: { padding: '24px' } },
        h('h1', null, 'Project photos'),
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' } },
          items.map(function (item, index) {
            return h(
              'figure',
              { key: index, style: { margin: 0 } },
              item.image ? h('img', { src: item.image, alt: item.alt || '', style: { width: '100%', borderRadius: '10px' } }) : null,
              h('figcaption', null, item.alt || ''),
            )
          }),
        ),
      )
    },
  })

  var PricingPreview = createClass({
    render: function () {
      var items = list(this.props.entry, 'items')
      return h(
        'div',
        { style: { padding: '24px', display: 'grid', gap: '16px' } },
        h('h1', null, 'Pricing'),
        items.map(function (item, index) {
          return h(
            'article',
            { key: index, style: { padding: '16px', background: '#f6f1e7', borderRadius: '12px' } },
            h('h2', null, item.name || ''),
            h('p', null, h('strong', null, item.range || '')),
            h('p', null, item.body || ''),
          )
        }),
      )
    },
  })

  var PagesPreview = createClass({
    render: function () {
      var entry = this.props.entry
      return h(
        'div',
        { style: { padding: '24px', display: 'grid', gap: '20px' } },
        h('section', null, h('p', null, field(entry, ['journalEyebrow'])), h('h1', null, field(entry, ['journalTitle']))),
        h('section', null, h('p', null, field(entry, ['projectsEyebrow'])), h('h1', null, field(entry, ['projectsTitle'])), h('p', null, field(entry, ['projectsLede']))),
        h('section', null, h('p', null, field(entry, ['pricingEyebrow'])), h('h1', null, field(entry, ['pricingTitle'])), h('p', null, field(entry, ['pricingLede']))),
        h('section', null, h('p', null, field(entry, ['estimateEyebrow'])), h('h1', null, field(entry, ['estimateTitle'])), h('p', null, field(entry, ['estimateLede']))),
      )
    },
  })

  CMS.registerPreviewTemplate('journal', JournalPreview)
  CMS.registerPreviewTemplate('projects', ProjectsPreview)
  CMS.registerPreviewTemplate('packages', PricingPreview)
  CMS.registerPreviewTemplate('pages', PagesPreview)
})()
