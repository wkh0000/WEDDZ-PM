// Lists as a PDF on the company's letterhead. jsPDF is large, so it is fetched the first time somebody presses the button.
import { today } from './dates'
import { formatDateTime } from './format'

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
/** The typeface built into PDFs has no Sinhala, Tamil or rare signs. Better a mark in their place than broken letters. */
const known = v => String(v ?? '').replace(/[  ]/g, ' ').replace(/−/g, '-').replace(/[^\n\x20-\x7e\xa0-\xff–—‘’‚“”„†‡•…‰‹›€™]+/g, '…')

/**
 * columns: [{ header, dataKey, align }], rows: objects by dataKey, summary: [{ label, value }] for the totals.
 * filename: without it, the title. orientation: 'landscape' for wide tables.
 */
export async function downloadTablePdf({ title, subtitle, columns, rows, summary = [], filename, orientation = 'portrait' }) {
  const [{ jsPDF }, { default: autoTable }, { C, COMPANY, FOOTER_ONE_LINE }, { LOGO_PNG, LOGO_ASPECT }] = await Promise.all([
    import('jspdf'), import('jspdf-autotable'), import('@/features/inventory/pdf/letterhead'), import('@/features/inventory/pdf/logo')
  ])
  const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4', compress: true })
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight(), side = 39.7, BAND = 52, FOOT = 26
  const type = (style, size, color) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...rgb(color)) }
  doc.setProperties({ title: known(title), author: COMPANY.name, creator: 'WEDDZ PM' })

  // Numbers, days and short words stay on one line; what is long shares the rest. Only when that fits the page.
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5)
  const widths = columns.map(c => Math.max(...[c.header, ...rows.map(r => r[c.dataKey])].map(v => doc.getTextWidth(known(v)))) + 13)
  const whole = widths.map(x => x <= 115), fits = widths.reduce((s, x, i) => s + (whole[i] ? x : 90), 0) <= w - 2 * side

  type('normal', 9, C.grey)
  const intro = subtitle ? doc.splitTextToSize(known(subtitle), w - 2 * side) : []
  autoTable(doc, {
    startY: BAND + 24 + intro.length * 12, margin: { left: side, right: side, top: BAND + 18, bottom: FOOT + 16 },
    head: [columns.map(c => known(c.header))], body: rows.map(r => columns.map(c => known(r[c.dataKey]))),
    theme: 'plain', styles: { font: 'helvetica', fontSize: 8.5, cellPadding: { top: 4.5, bottom: 4.5, left: 6, right: 6 }, textColor: rgb(C.text), valign: 'top', overflow: 'linebreak' },
    headStyles: { fillColor: rgb(C.navy), textColor: 255, fontStyle: 'bold', fontSize: 8 },
    columnStyles: Object.fromEntries(columns.map((c, i) => [i, { halign: c.align ?? 'left', ...(fits && whole[i] && { cellWidth: whole.every(Boolean) ? 'auto' : widths[i] }), ...(fits && whole.every(Boolean) && { minCellWidth: widths[i] }) }])),
    didParseCell: d => { if (d.section === 'head') d.cell.styles.halign = columns[d.column.index].align ?? 'left' },
    didDrawCell: d => { if (d.section === 'body') { doc.setDrawColor(...rgb(C.rule)); doc.setLineWidth(.4); doc.line(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height) } }
  })

  let y = doc.lastAutoTable.finalY
  if (summary.length) {
    const wide = 250, x = w - side - wide
    if (y + 14 + summary.length * 17 > h - FOOT - 14) { doc.addPage(); y = BAND + 4 }
    y += 14
    summary.forEach((s, i) => {
      const last = i === summary.length - 1
      if (last) { doc.setDrawColor(...rgb(C.text)); doc.setLineWidth(.7); doc.line(x, y - 1, w - side, y - 1) }
      type(last ? 'bold' : 'normal', 9.5, C.text)
      doc.text(known(s.label), x, y + 11)
      type('bold', 9.5, C.text)
      doc.text(known(s.value), w - side, y + 11, { align: 'right' })
      y += 17
    })
    // Two lines under the last total, as in the books.
    doc.setDrawColor(...rgb(C.text)); doc.setLineWidth(.7); doc.line(x, y, w - side, y); doc.line(x, y + 2.2, w - side, y + 2.2)
  }

  const pages = doc.getNumberOfPages(), made = `Made on ${formatDateTime(new Date())}`
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFillColor(...rgb(C.navy)); doc.rect(0, 0, w, BAND, 'F'); doc.rect(0, h - FOOT, w, FOOT, 'F')
    doc.setFillColor(...rgb(C.red)); doc.rect(0, BAND, w, 2.6, 'F')
    doc.addImage(LOGO_PNG, 'PNG', side, 14, 114, 114 / LOGO_ASPECT, 'logo', 'FAST')
    type('bold', 14, C.white); doc.text(known(title), w - side, 26, { align: 'right' })
    type('normal', 7.8, C.muted); doc.text(p === 1 ? made : `${made}, continued`, w - side, 39, { align: 'right' })
    type('normal', 7.4, C.footer); doc.text(FOOTER_ONE_LINE, side, h - 10); doc.text(`Page ${p} of ${pages}`, w - side, h - 10, { align: 'right' })
    if (p === 1 && intro.length) { type('normal', 9, C.grey); doc.text(intro, side, BAND + 21) }
  }
  doc.save(`${(filename || title).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-${today()}.pdf`)
}
