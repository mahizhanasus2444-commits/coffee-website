import { MENU, TEA_MENU, type Drink } from './data'

// The full restaurant menu. Every item has a 3D model `kind` (with `props` for its variant),
// a veg / non-veg mark and a short "how we make it".

export type Kind =
  | 'glass' | 'juice' | 'sandwich' | 'noodles'
  | 'croissant' | 'muffin' | 'donut' | 'puff' | 'cake'
  | 'gulab' | 'rasmalai' | 'ladoo' | 'jalebi' | 'katli'

export type Filling = 'lettuce' | 'tomato' | 'cheese' | 'paneer' | 'corn' | 'cucumber' | 'chutney' | 'potato' | 'chicken' | 'onion'
export interface JuiceProps { color: string; garnish: 'orange' | 'watermelon' | 'lemon' | 'mango' | 'cherry'; ice?: boolean; soda?: boolean; shake?: boolean }
export interface SandwichProps { fill: Filling[]; brown?: boolean }
export interface NoodleProps { color: string; toppings: ('peas' | 'carrot' | 'capsicum' | 'cheese' | 'chilli' | 'spring')[]; bowl: string; chopsticks?: boolean }

export interface MenuItem {
  id: string; name: string; note: string; price: number; veg: boolean; kind: Kind
  tag?: string; steps: string[]; ingredients?: string[]
  drink?: Drink; props?: JuiceProps | SandwichProps | NoodleProps
}
// How long a dish takes to be cooked on screen (three equal steps, matching its "How we make it").
export const MAKE_SECONDS = 10

export type IconName = 'Coffee' | 'Leaf' | 'CupSoda' | 'Sandwich' | 'Soup' | 'Croissant' | 'Candy'
export interface Category { id: string; label: string; icon: IconName; items: MenuItem[] }

const fromDrink = (d: Drink, steps: string[]): MenuItem => ({ id: d.id, name: d.name, note: d.note, price: d.price, veg: true, kind: 'glass', drink: d, steps })
const coffeeSteps = ['Grind fresh beans', 'Pull a double shot', 'Finish with milk & foam']
const teaSteps = ['Boil water with spices', 'Brew the tea strong', 'Add milk, strain & serve']

export const CATEGORIES: Category[] = [
  { id: 'coffee', label: 'Coffee', icon: 'Coffee', items: MENU.map((d, i) => ({ ...fromDrink(d, coffeeSteps), tag: i === 3 ? 'Bestseller' : undefined })) },
  { id: 'tea', label: 'Tea', icon: 'Leaf', items: TEA_MENU.map((d, i) => ({ ...fromDrink(d, teaSteps), tag: i === 0 ? 'Bestseller' : undefined })) },
  {
    id: 'juice', label: 'Juices & Shakes', icon: 'CupSoda', items: [
      { id: 'orange', name: 'Fresh Orange Juice', note: 'Six oranges squeezed to order. No sugar, no water.', price: 110, veg: true, kind: 'juice', tag: 'Fresh', steps: ['Pick ripe oranges', 'Cold-press to order', 'Serve chilled'], ingredients: ['Orange', 'Ice'], props: { color: '#f6921e', garnish: 'orange', ice: true } },
      { id: 'watermelon', name: 'Watermelon Juice', note: 'Sweet, cooling and blended with a pinch of black salt and mint.', price: 100, veg: true, kind: 'juice', steps: ['Cube the watermelon', 'Blend with mint', 'Strain over ice'], ingredients: ['Watermelon', 'Mint', 'Black salt'], props: { color: '#e8435a', garnish: 'watermelon', ice: true } },
      { id: 'mango', name: 'Mango Shake', note: 'Alphonso mango pulp blended thick with chilled milk.', price: 140, veg: true, kind: 'juice', tag: 'Bestseller', steps: ['Scoop Alphonso pulp', 'Blend with cold milk', 'Top with cream'], ingredients: ['Alphonso mango', 'Milk', 'Cream'], props: { color: '#f7b52c', garnish: 'mango', shake: true } },
      { id: 'choco-shake', name: 'Chocolate Shake', note: 'Belgian chocolate, vanilla ice cream and a drizzle of fudge.', price: 160, veg: true, kind: 'juice', steps: ['Melt dark chocolate', 'Blend with ice cream', 'Whip cream & drizzle'], ingredients: ['Dark chocolate', 'Ice cream', 'Milk'], props: { color: '#5a3320', garnish: 'cherry', shake: true } },
      { id: 'lime-soda', name: 'Fresh Lime Soda', note: 'Sweet or salted, with fresh lime and a lot of fizz.', price: 80, veg: true, kind: 'juice', steps: ['Squeeze fresh lime', 'Add sugar or salt', 'Top up with soda'], ingredients: ['Lime', 'Soda', 'Mint'], props: { color: '#d8ecb0', garnish: 'lemon', ice: true, soda: true } }
    ]
  },
  {
    id: 'sandwich', label: 'Sandwiches', icon: 'Sandwich', items: [
      { id: 'veg-grill', name: 'Veg Grilled Sandwich', note: 'Cucumber, tomato and potato with green chutney, grilled crisp.', price: 130, veg: true, kind: 'sandwich', tag: 'Bestseller', steps: ['Butter & chutney the bread', 'Layer the veggies', 'Grill till golden'], ingredients: ['Bread', 'Cucumber', 'Tomato', 'Potato', 'Mint chutney'], props: { fill: ['chutney', 'potato', 'cucumber', 'tomato'] } },
      { id: 'paneer-tikka', name: 'Paneer Tikka Sandwich', note: 'Tandoori paneer, onion and cheese on toasted brown bread.', price: 170, veg: true, kind: 'sandwich', steps: ['Marinate paneer in tikka masala', 'Layer with onion & cheese', 'Toast on the grill'], ingredients: ['Brown bread', 'Paneer tikka', 'Onion', 'Cheese'], props: { fill: ['chutney', 'paneer', 'onion', 'cheese'], brown: true } },
      { id: 'cheese-corn', name: 'Cheese Corn Sandwich', note: 'Sweet corn folded into melted cheese, grilled till it oozes.', price: 150, veg: true, kind: 'sandwich', steps: ['Mix corn with cheese', 'Spread thick', 'Grill till it melts'], ingredients: ['Bread', 'Sweet corn', 'Cheese'], props: { fill: ['corn', 'cheese', 'corn'] } },
      { id: 'bombay', name: 'Bombay Masala Toast', note: 'Mumbai street style: spiced potato, veggies and plenty of green chutney.', price: 120, veg: true, kind: 'sandwich', steps: ['Spread spiced potato', 'Add chutney & veggies', 'Toast with butter'], ingredients: ['Bread', 'Masala potato', 'Tomato', 'Onion', 'Chutney'], props: { fill: ['chutney', 'potato', 'tomato', 'onion'] } },
      { id: 'club', name: 'Chicken Club Sandwich', note: 'Grilled chicken, lettuce, tomato and cheese, triple-decker.', price: 210, veg: false, kind: 'sandwich', steps: ['Grill the chicken', 'Stack lettuce, tomato, cheese', 'Toast & cut corner to corner'], ingredients: ['Bread', 'Grilled chicken', 'Lettuce', 'Tomato', 'Cheese'], props: { fill: ['lettuce', 'chicken', 'tomato', 'cheese'] } }
    ]
  },
  {
    id: 'noodles', label: 'Maggi & Noodles', icon: 'Soup', items: [
      { id: 'masala-maggi', name: 'Classic Masala Maggi', note: 'The two-minute favourite, with peas and carrots, made our way.', price: 90, veg: true, kind: 'noodles', tag: 'Bestseller', steps: ['Boil water with masala', 'Add noodles & veggies', 'Simmer two minutes'], ingredients: ['Maggi noodles', 'Masala', 'Peas', 'Carrot'], props: { color: '#e9b44c', toppings: ['peas', 'carrot'], bowl: '#f3efe7' } },
      { id: 'cheese-maggi', name: 'Veg Cheese Maggi', note: 'Masala Maggi finished with a heap of grated cheese.', price: 120, veg: true, kind: 'noodles', steps: ['Cook masala Maggi', 'Toss in the veggies', 'Bury under grated cheese'], ingredients: ['Maggi noodles', 'Cheese', 'Capsicum', 'Peas'], props: { color: '#ebbb55', toppings: ['peas', 'capsicum', 'cheese'], bowl: '#2f3a44' } },
      { id: 'hakka', name: 'Veg Hakka Noodles', note: 'Wok-tossed with cabbage, capsicum, carrot and soy.', price: 150, veg: true, kind: 'noodles', steps: ['Boil & drain noodles', 'Wok-toss the veggies', 'Toss with soy & pepper'], ingredients: ['Noodles', 'Capsicum', 'Carrot', 'Spring onion', 'Soy'], props: { color: '#e6cf9a', toppings: ['capsicum', 'carrot', 'spring'], bowl: '#1f1f22', chopsticks: true } },
      { id: 'schezwan', name: 'Schezwan Noodles', note: 'Fiery Schezwan sauce, garlic and crunchy vegetables.', price: 170, veg: true, kind: 'noodles', steps: ['Fry garlic & chillies', 'Add Schezwan sauce', 'Toss the noodles hot'], ingredients: ['Noodles', 'Schezwan sauce', 'Garlic', 'Chilli'], props: { color: '#c8572e', toppings: ['capsicum', 'chilli', 'spring'], bowl: '#f3efe7', chopsticks: true } }
    ]
  },
  {
    id: 'bakery', label: 'Bakery', icon: 'Croissant', items: [
      { id: 'croissant', name: 'Butter Croissant', note: 'Twenty-seven flaky layers, baked every morning.', price: 110, veg: true, kind: 'croissant', tag: 'Fresh', steps: ['Laminate dough with butter', 'Roll into crescents', 'Bake till golden'], ingredients: ['Flour', 'Butter', 'Yeast'] },
      { id: 'muffin', name: 'Choco Chip Muffin', note: 'Soft, domed and packed with dark chocolate chips.', price: 90, veg: true, kind: 'muffin', steps: ['Fold chips into batter', 'Fill the cases', 'Bake till domed'], ingredients: ['Flour', 'Cocoa', 'Chocolate chips'] },
      { id: 'donut', name: 'Glazed Donut', note: 'Light yeast donut, strawberry glaze and sprinkles.', price: 80, veg: true, kind: 'donut', steps: ['Proof the dough', 'Fry till puffed', 'Dip in glaze & sprinkle'], ingredients: ['Flour', 'Strawberry glaze', 'Sprinkles'] },
      { id: 'puff', name: 'Veg Puff', note: 'Flaky puff pastry filled with spiced potato and peas.', price: 40, veg: true, kind: 'puff', tag: 'Bestseller', steps: ['Cook spiced potato filling', 'Wrap in puff pastry', 'Bake till flaky'], ingredients: ['Puff pastry', 'Potato', 'Peas', 'Spices'] },
      { id: 'black-forest', name: 'Black Forest Pastry', note: 'Chocolate sponge, whipped cream and cherries.', price: 120, veg: true, kind: 'cake', steps: ['Bake chocolate sponge', 'Layer with cream & cherries', 'Finish with shavings'], ingredients: ['Chocolate sponge', 'Cream', 'Cherries'] }
    ]
  },
  {
    id: 'sweets', label: 'Sweets', icon: 'Candy', items: [
      { id: 'gulab', name: 'Gulab Jamun', note: 'Soft khoya dumplings soaked in warm cardamom syrup.', price: 70, veg: true, kind: 'gulab', tag: 'Bestseller', steps: ['Knead khoya dough', 'Fry low & slow', 'Soak in cardamom syrup'], ingredients: ['Khoya', 'Sugar syrup', 'Cardamom'] },
      { id: 'rasmalai', name: 'Rasmalai', note: 'Chenna discs in chilled saffron milk with pistachio.', price: 90, veg: true, kind: 'rasmalai', steps: ['Make soft chenna discs', 'Simmer in saffron milk', 'Chill & garnish'], ingredients: ['Chenna', 'Saffron milk', 'Pistachio'] },
      { id: 'ladoo', name: 'Motichoor Ladoo', note: 'Tiny saffron boondi pressed into melt-in-the-mouth balls.', price: 60, veg: true, kind: 'ladoo', steps: ['Fry tiny boondi', 'Soak in syrup', 'Shape into ladoos'], ingredients: ['Gram flour', 'Ghee', 'Saffron'] },
      { id: 'jalebi', name: 'Jalebi', note: 'Crisp spirals fried in ghee and dunked in syrup.', price: 60, veg: true, kind: 'jalebi', steps: ['Ferment the batter', 'Pipe spirals into ghee', 'Dunk in warm syrup'], ingredients: ['Flour', 'Ghee', 'Sugar syrup'] },
      { id: 'katli', name: 'Kaju Katli', note: 'Cashew fudge diamonds finished with silver leaf.', price: 110, veg: true, kind: 'katli', steps: ['Grind cashews fine', 'Cook with sugar syrup', 'Roll, cut & add silver leaf'], ingredients: ['Cashew', 'Sugar', 'Silver leaf'] }
    ]
  }
]
