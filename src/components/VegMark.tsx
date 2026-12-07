// Indian menu convention: green square-dot for veg, red for non-veg.
export function VegMark({ veg }: { veg: boolean }) {
  return (
    <span aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'} title={veg ? 'Veg' : 'Non-veg'} className={`inline-grid place-items-center w-3.5 h-3.5 border-[1.5px] rounded-[3px] shrink-0 ${veg ? 'border-green-600' : 'border-red-600'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${veg ? 'bg-green-600' : 'bg-red-600'}`} />
    </span>
  )
}
