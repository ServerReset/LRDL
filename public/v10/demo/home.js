const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const born = (n, y) => `${y}-${iso(n).slice(5)}`;

export default {
  title: "Home",
  icon: "house",
  lead: "Plants, dinners, bills and bins. The unglamorous software that keeps a house going.",
  demos: [
    { title: "Plants", wide: true, html: `<lr-plants title="Windowsill" items="Monstera|7|3|leaf; Boston fern|3|5|fern; Gerbera|4|4|flower; Gerald|21|6|cactus; Basil|2|1|leaf; Peace lily|6|2|flower"></lr-plants>` },
    { title: "Pets", html: `<lr-pets items="Biscuit|dog|Breakfast@07:30,Walk@08:00,Flea tablet@12:00,Dinner@18:00|30.4,30.9,30.7,31.2,31.6,31.4; Mochi|cat|Breakfast@07:00,Litter@19:00|4.1,4.2,4.2,4.3|sky"></lr-pets>` },
    { title: "Shopping list", html: `<lr-shopping-list id="groceries" items="Bananas|6; Spinach; Sourdough; Oat milk|2; Eggs|12; Feta; Chicken thighs|500 g; Chopped tomatoes|2 tins; Red lentils; Washing up liquid"></lr-shopping-list>` },
    { title: "Chores", wide: true, html: `<lr-chores people="Priya; Sam; Jonah" items="Bins|1; Bathroom|4; Hoovering|3; Dishwasher|2; Water the garden|2; Clean the fridge|3; Laundry|3; Feed the sourdough|1"></lr-chores>` },
    { title: "Meal plan", wide: true, html: `<lr-meal-plan title="This week" to="#groceries" meals="Lunch; Dinner" items="Lentil dal|red lentils,onion,ginger,rice; Fish tacos|cod,tortillas,lime,cabbage; Mushroom risotto|mushrooms,rice,parmesan,onion; Shakshuka|eggs,chopped tomatoes,peppers,feta; Leftovers; Pesto pasta|pasta,basil,parmesan; Roast chicken|chicken,potatoes,carrots,lemon" plan="Mon|Lunch|Leftovers; Mon|Dinner|Lentil dal; Tue|Dinner|Fish tacos; Wed|Lunch|Pesto pasta; Wed|Dinner|Shakshuka; Thu|Dinner|Mushroom risotto; Fri|Dinner|Fish tacos; Sat|Lunch|Shakshuka; Sun|Dinner|Roast chicken"></lr-meal-plan>` },
    { title: "Subscriptions", html: `<lr-subscriptions currency="GBP" items="Film streaming|10.99|month|${iso(2)}; Music, family|19.99|month|${iso(9)}; Cloud storage|2.99|month|${iso(14)}; The gym you visit|32.50|month|${iso(21)}; Domain name|14.00|year|${iso(27)}; Window cleaner|18|quarter|${iso(44)}"></lr-subscriptions>` },
    { title: "Car log", html: `<lr-car-log title="The Golf" currency="GBP" service="15000" serviced="41200" items="${iso(-120)}|48210|41|60.27; ${iso(-101)}|48902|42.6|63.05; ${iso(-85)}|49540|38.1|55.63; ${iso(-66)}|50266|45.9|68.39; ${iso(-49)}|50893|37.2|54.31; ${iso(-31)}|51540|40.8|60.79; ${iso(-16)}|52231|41.5|60.18; ${iso(-3)}|52930|39.4|57.52"></lr-car-log>` },
    { title: "Wardrobe", wide: true, html: `<lr-wardrobe></lr-wardrobe>` },
    { title: "Watchlist", wide: true, html: `<lr-watchlist items="The Quiet Harbour|series|3|8; Paper Moons|film|0|1|104; Night Shift at the Aquarium|series|9|10; Seventeen Summers|film|0|1|131; A Field in Winter|film|1|1|96; Lighthouse Keepers|series|0|6"></lr-watchlist>` },
    { title: "Book shelf", wide: true, html: `<lr-shelf title="The shelf" items="Piranesi|Susanna Clarke|5; Middlemarch|George Eliot|4; The Hobbit|J. R. R. Tolkien|5; Beloved|Toni Morrison; Dune|Frank Herbert|3; Stoner|John Williams|4; Emma|Jane Austen; Gilead|Marilynne Robinson|4; Circe|Madeline Miller|3; The Waves|Virginia Woolf; Kindred|Octavia Butler|5; Orlando|Virginia Woolf"></lr-shelf>` },
    { title: "Record shelf", html: `<lr-shelf kind="records" title="Records" items="Blue|Joni Mitchell|5|sky; Kind of Blue|Miles Davis|5; Rumours|Fleetwood Mac|4; Discovery|Daft Punk|4; Pink Moon|Nick Drake; Graceland|Paul Simon|3; Dummy|Portishead"></lr-shelf>` },
    { title: "Birthdays", wide: true, html: `<lr-birthdays items="Maya|${born(12, 1993)}|Secateurs*,That ceramics class,Wool socks; Grandad|${born(34, 1948)}|Large print crosswords; Theo|${born(71, 2019)}|Dinosaur anything; Ines|${born(140, 1990)}"></lr-birthdays>` },
    { title: "Packing", wide: true, html: `<lr-packing title="Lisbon" trip="city" weather="hot" nights="4" items="Film camera|Extras"></lr-packing>` },
  ],
};
