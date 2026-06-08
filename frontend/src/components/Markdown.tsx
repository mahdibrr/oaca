import { Fragment, type ReactNode } from 'react'

// ── Rendu Markdown léger (sans dépendance) ────────────────────────────────────
// Couvre ce que produit le rapport IA : titres, gras/italique/code en ligne,
// listes à puces et numérotées, tableaux, citations, règles horizontales.

// Inline : **gras**, *italique*, `code`
function renderInline(text: string, keyBase: string): ReactNode[] {
  const tokens: ReactNode[] = []
  const regex = /(\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) tokens.push(text.slice(last, m.index))
    const key = `${keyBase}-${i++}`
    if (m[2] !== undefined) {
      tokens.push(<strong key={key} className="font-semibold text-stone-900">{m[2]}</strong>)
    } else if (m[3] !== undefined) {
      tokens.push(<em key={key} className="italic">{m[3]}</em>)
    } else if (m[4] !== undefined) {
      tokens.push(
        <code key={key} className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[0.85em] text-tu-red">
          {m[4]}
        </code>,
      )
    }
    last = m.index + m[0].length
  }
  if (last < text.length) tokens.push(text.slice(last))
  return tokens
}

function Table({ rows, keyBase }: { rows: string[]; keyBase: string }) {
  // rows : lignes brutes commençant et finissant par |
  const split = (line: string) =>
    line.replace(/^\||\|$/g, '').split('|').map(c => c.trim())
  const header = split(rows[0])
  const body = rows.slice(2).map(split) // rows[1] = séparateur ---
  return (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-stone-200 text-left">
            {header.map((h, i) => (
              <th key={i} className="px-3 py-2 text-2xs font-semibold uppercase tracking-wide text-stone-500">
                {renderInline(h, `${keyBase}-h-${i}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((cells, r) => (
            <tr key={r} className="border-b border-stone-100 last:border-0">
              {cells.map((c, ci) => (
                <td key={ci} className="px-3 py-2 text-stone-700 tabnum">
                  {renderInline(c, `${keyBase}-${r}-${ci}`)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let key = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    // Ligne vide
    if (!trimmed) { i++; continue }

    // Règle horizontale
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={key++} className="my-4 border-stone-200" />)
      i++
      continue
    }

    // Titres
    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed)
    if (heading) {
      const level = heading[1].length
      const content = renderInline(heading[2], `h-${key}`)
      if (level === 1) {
        blocks.push(<h1 key={key++} className="mb-3 mt-1 text-xl font-bold text-stone-900">{content}</h1>)
      } else if (level === 2) {
        blocks.push(
          <h2 key={key++} className="mb-2 mt-5 border-l-4 border-tu-red pl-2.5 text-base font-bold text-stone-800">
            {content}
          </h2>,
        )
      } else {
        blocks.push(<h3 key={key++} className="mb-1.5 mt-3 text-sm font-semibold text-stone-700">{content}</h3>)
      }
      i++
      continue
    }

    // Tableau
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|?[\s:|-]+\|?$/.test(lines[i + 1].trim())) {
      const tbl: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tbl.push(lines[i].trim())
        i++
      }
      blocks.push(<Table key={key++} rows={tbl} keyBase={`t-${key}`} />)
      continue
    }

    // Citation
    if (trimmed.startsWith('>')) {
      const quote: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quote.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      blocks.push(
        <blockquote key={key++} className="my-3 border-l-4 border-stone-300 bg-stone-50 px-3 py-2 text-sm italic text-stone-600">
          {renderInline(quote.join(' '), `q-${key}`)}
        </blockquote>,
      )
      continue
    }

    // Liste à puces
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''))
        i++
      }
      blocks.push(
        <ul key={key++} className="my-2 space-y-1 pl-1">
          {items.map((it, idx) => (
            <li key={idx} className="flex gap-2 text-sm leading-relaxed text-stone-700">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-tu-red" />
              <span>{renderInline(it, `li-${key}-${idx}`)}</span>
            </li>
          ))}
        </ul>,
      )
      continue
    }

    // Liste numérotée
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
        i++
      }
      blocks.push(
        <ol key={key++} className="my-2 space-y-1 pl-1">
          {items.map((it, idx) => (
            <li key={idx} className="flex gap-2.5 text-sm leading-relaxed text-stone-700">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-tu-pale text-2xs font-semibold text-tu-red">
                {idx + 1}
              </span>
              <span>{renderInline(it, `ol-${key}-${idx}`)}</span>
            </li>
          ))}
        </ol>,
      )
      continue
    }

    // Paragraphe (regroupe les lignes consécutives)
    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6})\s/.test(lines[i].trim()) &&
      !/^[-*]\s/.test(lines[i].trim()) &&
      !/^\d+\.\s/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('|') &&
      !lines[i].trim().startsWith('>') &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim())
      i++
    }
    blocks.push(
      <p key={key++} className="my-2 text-sm leading-relaxed text-stone-700">
        {renderInline(para.join(' '), `p-${key}`)}
      </p>,
    )
  }

  return <div>{blocks.map((b, idx) => <Fragment key={idx}>{b}</Fragment>)}</div>
}
