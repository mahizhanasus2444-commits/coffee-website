import { lazy } from 'react'
import PinnedStory, { type Step } from './PinnedStory'

const TeaOriginScene = lazy(() => import('./three/TeaOriginScene'))
const TeaBrewScene = lazy(() => import('./three/TeaBrewScene'))

const ORIGIN: Step[] = [
  { n: '01', title: 'Two leaves and a bud', text: 'Only the tender tip of each shoot is plucked by hand, early in the morning on the estate.', at: 0 },
  { n: '02', title: 'Withered', text: 'Spread thin on bamboo trays, the leaves soften for hours as they lose their moisture.', at: .25 },
  { n: '03', title: 'Rolled & oxidised', text: 'Rolling breaks the cells; the leaves slowly turn from green to copper to deep brown.', at: .5 },
  { n: '04', title: 'Dried & sorted', text: 'Fired dry, then sifted into strong, dark granules, ready for the tin.', at: .75 }
]

const CHAI: Step[] = [
  { n: '01', title: 'Bring water to a boil', text: 'Fresh water on a high flame, until it rolls.', at: 0 },
  { n: '02', title: 'Tea, ginger & elaichi', text: 'A spoon of strong tea, crushed ginger and cardamom, simmered till deep amber.', at: .22 },
  { n: '03', title: 'Milk & sugar', text: 'Whole milk goes in and the chai boils up twice, rich and caramel-coloured.', at: .46 },
  { n: '04', title: 'Strain & serve', text: 'Poured from a height through the strainer, frothy and hot, into a glass.', at: .72 }
]

// The tea journey: estate to leaf, then a pot of masala chai.
export function TeaOrigin({ gl }: { gl: boolean }) {
  return (
    <PinnedStory
      id="tea" eyebrow="Tea · From estate to leaf" steps={ORIGIN} height="h-[300vh]" gl={gl} eager={false}
      label="Tea leaves being plucked, withered, rolled and dried"
      scene={(progress) => <TeaOriginScene progress={progress} />}
    />
  )
}

export function TeaBrew({ gl }: { gl: boolean }) {
  return (
    <PinnedStory
      id="chai" eyebrow="Tea · Masala chai" steps={CHAI} height="h-[280vh]" gl={gl} eager={false}
      label="Masala chai being boiled, spiced, milked and strained into a glass"
      scene={(progress) => <TeaBrewScene progress={progress} />}
    />
  )
}

export default function Tea({ gl }: { gl: boolean }) {
  return (
    <>
      <TeaOrigin gl={gl} />
      <TeaBrew gl={gl} />
    </>
  )
}
