import plugin from 'tailwindcss/plugin'

enum Size {
  Small = 4,
  Large = 8,
}

export default plugin(({ addUtilities }): void => {
  addUtilities({ '.size-chip': { width: `${Size.Large}px`, height: `${Size.Small}px` } })
})
