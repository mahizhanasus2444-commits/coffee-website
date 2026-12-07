import { lazy } from 'react'
import PinnedStory, { type Step } from './PinnedStory'

const OriginScene = lazy(() => import('./three/OriginScene'))

const STEPS: Step[] = [
  { n: '01', title: 'Hand-picked', text: 'Cherries ripen from green to deep red on the branch, and only the ripe ones are picked.', at: 0 },
  { n: '02', title: 'Processed & sun-dried', text: 'The fruit is pulped away and the green beans dry slowly on raised beds for two weeks.', at: .25 },
  { n: '03', title: 'Roasted', text: 'Twelve minutes in the drum: green to golden, cinnamon, then a rich medium-dark brown.', at: .5 },
  { n: '04', title: 'Ground to powder', text: 'Burr-ground just before brewing, so the powder keeps every bit of its aroma.', at: .75 }
]

// Step 1 of the journey: how the coffee powder is made, from cherry to grounds.
export default function Origin({ gl }: { gl: boolean }) {
  return (
    <PinnedStory
      id="origin" eyebrow="From farm to powder" steps={STEPS} height="h-[300vh]" gl={gl}
      label="Coffee cherries being harvested, dried, roasted and ground into powder"
      scene={(progress) => <OriginScene progress={progress} />}
    />
  )
}
