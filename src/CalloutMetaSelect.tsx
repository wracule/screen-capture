import { useState } from 'react'
import type { ReactNode } from 'react'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'

export type CalloutMetaOption<T extends string> = {
  id: T
  label: string
  icon: ReactNode
}

type CalloutMetaSelectProps<T extends string> = {
  /** Field name, used for the tooltip and the accessible label ("Target: Target Area"). */
  label: string
  value: T
  options: readonly CalloutMetaOption<T>[]
  onChange: (value: T) => void
  variant?: 'chip' | 'plain'
}

/** Compact dropdown for a callout setting in the side panel; the menu renders in a portal so the list never clips it. */
export function CalloutMetaSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  variant = 'plain',
}: CalloutMetaSelectProps<T>) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const selected = options.find((option) => option.id === value) ?? options[0]!
  const open = anchorEl != null

  return (
    <>
      <Tooltip title={label} placement="top" disableInteractive enterDelay={500}>
        <button
          type="button"
          className={`callout-meta-select callout-meta-select--${variant}` + (open ? ' callout-meta-select--open' : '')}
          aria-label={`${label}: ${selected.label}`}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={(e) => setAnchorEl(e.currentTarget)}
        >
          {variant === 'plain' ? (
            <span className="callout-meta-select__icon" aria-hidden>
              {selected.icon}
            </span>
          ) : null}
          <span className="callout-meta-select__value">{selected.label}</span>
          <ArrowDropDownIcon className="callout-meta-select__caret" aria-hidden />
        </button>
      </Tooltip>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: { className: 'callout-meta-select__menu' },
          list: { dense: true, 'aria-label': label },
        }}
      >
        <li className="callout-meta-select__menu-heading" aria-hidden>
          {label}
        </li>
        {options.map((option) => (
          <MenuItem
            key={option.id}
            selected={option.id === value}
            className="callout-meta-select__menu-item"
            onClick={() => {
              onChange(option.id)
              setAnchorEl(null)
            }}
          >
            <span className="callout-meta-select__icon" aria-hidden>
              {option.icon}
            </span>
            <span className="callout-meta-select__menu-label">{option.label}</span>
            {option.id === value ? <CheckRoundedIcon className="callout-meta-select__check" aria-hidden /> : null}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
