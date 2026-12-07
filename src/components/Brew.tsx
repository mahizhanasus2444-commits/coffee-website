import { lazy } from 'react'
import PinnedStory, { type Step } from './PinnedStory'

const BrewScene = lazy(() => import('./three/BrewScene'))

const STEPS: Step[] = [
  { n: '01', title: 'Dose, tamp & lock', text: '18 g of fresh powder into the basket, tamped level, then twisted into the group head.', at: 0 },
  { n: '02', title: 'Pull the shot', text: 'Nine bars of pressure for 28 seconds. Two dark ribbons, a crown of golden crema.', at: .2 },
  { n: '03', title: 'Steam & pour the milk', text: 'Milk stretched under the steam wand to a silky 60°C, then poured slowly into the espresso.', at: .44 },
  { n: '04', title: 'Finish & serve', text: 'A rosetta on top, a little steam, and it is yours.', at: .76 }
]

// Step 2 of the journey: making the drink with the powder.
export default function Brew({ gl }: { gl: boolean }) {
  return (
    <PinnedStory
      id="brew" eyebrow="How we brew" steps={STEPS} height="h-[280vh]" gl={gl}
      label="A latte being made, step by step"
      scene={(progress) => <BrewScene progress={progress} />}
    />
  )
}
