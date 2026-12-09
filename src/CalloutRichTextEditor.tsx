import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FocusEvent as ReactFocusEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatUnderlinedIcon from '@mui/icons-material/FormatUnderlined'
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft'
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter'
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import LinkRoundedIcon from '@mui/icons-material/LinkRounded'
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import GraphicEqIcon from '@mui/icons-material/GraphicEq'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import Tooltip from '@mui/material/Tooltip'
import './CalloutRichTextEditor.css'

export type CalloutMedia = {
  kind: 'image' | 'video' | 'audio'
  url: string
  name: string
}

type Align = 'left' | 'center' | 'right'
type BlockStyle = 'p' | 'h3' | 'h4'

type FormatState = {
  bold: boolean
  italic: boolean
  underline: boolean
  list: boolean
  link: boolean
  align: Align
  block: BlockStyle
}

const EMPTY_FORMATS: FormatState = {
  bold: false,
  italic: false,
  underline: false,
  list: false,
  link: false,
  align: 'left',
  block: 'p',
}

const BLOCK_OPTIONS: { id: BlockStyle; label: string }[] = [
  { id: 'p', label: 'Normal text' },
  { id: 'h3', label: 'Heading' },
  { id: 'h4', label: 'Subheading' },
]

const NEXT_ALIGN: Record<Align, Align> = { left: 'center', center: 'right', right: 'left' }
const ALIGN_COMMAND: Record<Align, string> = {
  left: 'justifyLeft',
  center: 'justifyCenter',
  right: 'justifyRight',
}

/** True when rich text HTML has visible content (text or media). */
export function richTextHasContent(html: string): boolean {
  if (/<(img|video|audio)\b/i.test(html)) return true
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function normalizeLinkUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(withScheme)
    return url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:' ? url.href : null
  } catch {
    return null
  }
}

function closestInEditor(editor: HTMLElement, tagNames: string[]): HTMLElement | null {
  const selection = document.getSelection()
  let node: Node | null = selection?.anchorNode ?? null
  while (node && node !== editor) {
    if (node instanceof HTMLElement && tagNames.includes(node.tagName)) return node
    node = node.parentNode
  }
  return null
}

type ToolbarButtonProps = {
  label: string
  active?: boolean
  disabled?: boolean
  className?: string
  onClick?: () => void
  children: ReactNode
}

/** `onMouseDown` preventDefault keeps focus and the text selection in the editor. */
function ToolbarButton({ label, active, disabled, className, onClick, children }: ToolbarButtonProps) {
  return (
    <Tooltip title={label} placement="top" disableInteractive enterDelay={500}>
      <span className="callout-rte__btn-wrap">
        <button
          type="button"
          className={
            'callout-rte__btn' +
            (active ? ' callout-rte__btn--active' : '') +
            (className ? ` ${className}` : '')
          }
          aria-label={label}
          aria-pressed={active}
          aria-disabled={disabled || undefined}
          tabIndex={-1}
          onMouseDown={(e: ReactMouseEvent) => e.preventDefault()}
          onClick={disabled ? undefined : onClick}
        >
          {children}
        </button>
      </span>
    </Tooltip>
  )
}

type CalloutRichTextEditorProps = {
  html: string
  placeholder: string
  ariaLabel: string
  onChange: (html: string) => void
  onFocus?: () => void
  /** Called with a picked image, video or audio file; a callout holds one media item, and adding replaces it. */
  onAddMedia?: (media: CalloutMedia) => void
  hasMedia?: boolean
  /** Media thumbnail shown inside the box, left of the text, while editing. */
  media?: ReactNode
  /** Shown inside the box under the text while editing (a sound bite). */
  footer?: ReactNode
}

/**
 * Callout body editor: a contentEditable area whose formatting toolbar shows only while it has focus.
 * Uncontrolled while focused (so the caret never jumps); re-syncs from `html` when not focused.
 */
export function CalloutRichTextEditor({
  html,
  placeholder,
  ariaLabel,
  onChange,
  onFocus,
  onAddMedia,
  hasMedia = false,
  media,
  footer,
}: CalloutRichTextEditorProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const mediaInputRefs = {
    image: useRef<HTMLInputElement>(null),
    video: useRef<HTMLInputElement>(null),
    audio: useRef<HTMLInputElement>(null),
  }
  const editorRef = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState(false)
  const [formats, setFormats] = useState<FormatState>(EMPTY_FORMATS)
  const [blockMenuOpen, setBlockMenuOpen] = useState(false)

  useLayoutEffect(() => {
    const el = editorRef.current
    if (!el || document.activeElement === el) return
    if (el.innerHTML !== html) el.innerHTML = html
  }, [html])

  const refreshFormats = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    const selection = document.getSelection()
    if (!selection || !el.contains(selection.anchorNode)) return
    const align: Align = document.queryCommandState('justifyCenter')
      ? 'center'
      : document.queryCommandState('justifyRight')
        ? 'right'
        : 'left'
    const heading = closestInEditor(el, ['H3', 'H4'])
    setFormats({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      list: document.queryCommandState('insertUnorderedList'),
      link: closestInEditor(el, ['A']) != null,
      align,
      block: heading ? (heading.tagName.toLowerCase() as BlockStyle) : 'p',
    })
  }, [])

  useEffect(() => {
    if (!focused) return
    document.addEventListener('selectionchange', refreshFormats)
    return () => document.removeEventListener('selectionchange', refreshFormats)
  }, [focused, refreshFormats])

  const emitChange = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    // Chrome leaves a stray <br> (or empty block) behind when everything is deleted; clear it so the placeholder shows.
    if (!richTextHasContent(el.innerHTML) && el.innerHTML !== '') el.innerHTML = ''
    onChange(el.innerHTML)
  }, [onChange])

  const run = useCallback(
    (command: string, value?: string) => {
      const el = editorRef.current
      if (!el) return
      if (document.activeElement !== el) el.focus()
      document.execCommand(command, false, value)
      emitChange()
      refreshFormats()
    },
    [emitChange, refreshFormats],
  )

  const insertLink = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    const existing = closestInEditor(el, ['A'])
    if (existing) {
      run('unlink')
      return
    }
    const selection = document.getSelection()
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null
    const raw = window.prompt('Link URL', 'https://')
    const url = raw == null ? null : normalizeLinkUrl(raw)
    el.focus()
    if (range && selection) {
      selection.removeAllRanges()
      selection.addRange(range)
    }
    if (!url) return
    if (range && !range.collapsed) {
      run('createLink', url)
    } else {
      run('insertHTML', `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`)
    }
  }, [run])

  const onRootFocus = () => {
    if (!focused) {
      document.execCommand('defaultParagraphSeparator', false, 'p')
      setFocused(true)
      onFocus?.()
    }
  }

  const onRootBlur = (e: ReactFocusEvent<HTMLDivElement>) => {
    const next = e.relatedTarget
    if (next instanceof Node && rootRef.current?.contains(next)) return
    setFocused(false)
    setBlockMenuOpen(false)
  }

  const AlignIcon =
    formats.align === 'center' ? FormatAlignCenterIcon : formats.align === 'right' ? FormatAlignRightIcon : FormatAlignLeftIcon

  return (
    <div
      ref={rootRef}
      className={'callout-rte' + (focused ? ' callout-rte--focused' : '')}
      onFocus={onRootFocus}
      onBlur={onRootBlur}
    >
      {focused ? (
        <div className="callout-rte__toolbar" role="toolbar" aria-label="Text formatting">
          <div className="callout-rte__group">
            <ToolbarButton label="Bold (⌘B)" active={formats.bold} onClick={() => run('bold')}>
              <FormatBoldIcon fontSize="small" />
            </ToolbarButton>
            <ToolbarButton label="Italic (⌘I)" active={formats.italic} onClick={() => run('italic')}>
              <FormatItalicIcon fontSize="small" />
            </ToolbarButton>
            <ToolbarButton label="Underline (⌘U)" active={formats.underline} onClick={() => run('underline')}>
              <FormatUnderlinedIcon fontSize="small" />
            </ToolbarButton>
            <ToolbarButton
              label={`Align ${NEXT_ALIGN[formats.align]}`}
              onClick={() => run(ALIGN_COMMAND[NEXT_ALIGN[formats.align]])}
            >
              <AlignIcon fontSize="small" />
            </ToolbarButton>
            <div className="callout-rte__menu-anchor">
              <ToolbarButton
                label="Text style"
                active={blockMenuOpen}
                className="callout-rte__btn--paragraph"
                onClick={() => setBlockMenuOpen((open) => !open)}
              >
                <span className="callout-rte__pilcrow" aria-hidden>
                  ¶
                </span>
                <ArrowDropDownIcon className="callout-rte__caret" aria-hidden />
              </ToolbarButton>
              {blockMenuOpen ? (
                <div className="callout-rte__menu" role="menu">
                  {BLOCK_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={formats.block === option.id}
                      className={
                        'callout-rte__menu-item' +
                        ` callout-rte__menu-item--${option.id}` +
                        (formats.block === option.id ? ' callout-rte__menu-item--selected' : '')
                      }
                      tabIndex={-1}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        run('formatBlock', option.id)
                        setBlockMenuOpen(false)
                      }}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <ToolbarButton label="AI rewrite (coming soon)" disabled className="callout-rte__btn--ai">
              <svg width="0" height="0" aria-hidden focusable="false" style={{ position: 'absolute' }}>
                <defs>
                  <linearGradient id="callout-rte-ai-gradient" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ff2d78" />
                    <stop offset="100%" stopColor="#ff9356" />
                  </linearGradient>
                </defs>
              </svg>
              <AutoAwesomeIcon fontSize="small" sx={{ fill: 'url(#callout-rte-ai-gradient)' }} />
            </ToolbarButton>
          </div>
          <div className="callout-rte__group">
            <ToolbarButton label="Bulleted list" active={formats.list} onClick={() => run('insertUnorderedList')}>
              <FormatListBulletedIcon fontSize="small" />
            </ToolbarButton>
            <ToolbarButton label={formats.link ? 'Remove link' : 'Add link'} active={formats.link} onClick={insertLink}>
              <LinkRoundedIcon fontSize="small" />
            </ToolbarButton>
          </div>
          <div className="callout-rte__group">
            <ToolbarButton
              label={hasMedia ? 'Replace media with an image' : 'Add image'}
              disabled={!onAddMedia}
              onClick={() => mediaInputRefs.image.current?.click()}
            >
              <AddPhotoAlternateOutlinedIcon fontSize="small" />
            </ToolbarButton>
            <ToolbarButton
              label={hasMedia ? 'Replace media with a sound bite' : 'Add sound bite'}
              disabled={!onAddMedia}
              onClick={() => mediaInputRefs.audio.current?.click()}
            >
              <GraphicEqIcon fontSize="small" />
            </ToolbarButton>
            <ToolbarButton
              label={hasMedia ? 'Replace media with a video' : 'Add video'}
              disabled={!onAddMedia}
              onClick={() => mediaInputRefs.video.current?.click()}
            >
              <VideocamOutlinedIcon fontSize="small" />
            </ToolbarButton>
          </div>
          <div className="callout-rte__group">
            <ToolbarButton label="More (coming soon)" disabled>
              <MoreHorizIcon fontSize="small" />
            </ToolbarButton>
          </div>
        </div>
      ) : null}
      {(['image', 'video', 'audio'] as const).map((kind) => (
        <input
          key={kind}
          ref={mediaInputRefs[kind]}
          type="file"
          accept={`${kind}/*`}
          hidden
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file || !onAddMedia) return
            onAddMedia({ kind, url: URL.createObjectURL(file), name: file.name })
          }}
        />
      ))}
      <div className="callout-rte__body">
        {focused && media ? <div className="callout-rte__media">{media}</div> : null}
        <div
          ref={editorRef}
          className="callout-rte__editor callout-rich-text"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel}
          data-placeholder={placeholder}
          spellCheck
          onInput={emitChange}
          onKeyUp={refreshFormats}
          onMouseUp={refreshFormats}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.blur()
          }}
          onPaste={(e) => {
            // Paste as plain text so foreign markup and attributes never reach the callout.
            e.preventDefault()
            const text = e.clipboardData.getData('text/plain')
            document.execCommand('insertText', false, text)
          }}
        />
      </div>
      {focused && footer ? <div className="callout-rte__footer">{footer}</div> : null}
    </div>
  )
}
