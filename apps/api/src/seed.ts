import type { PlaceCategory, PlaceInput, PlaceStatus } from "@atlas/shared";

export interface SeedPlace extends PlaceInput {
  daysAgo: number;
}

export const SEED_PLACES: SeedPlace[] = [
  {
    name: "Kyoto",
    country: "Japan",
    category: "culture",
    status: "visited",
    notes:
      "Walked the vermilion torii gates of Fushimi Inari before sunrise, then spent the afternoon wandering the quiet lanes of Gion. The tea ceremony at a tiny machiya was the highlight of the whole trip.",
    lat: 35.0116,
    lng: 135.7681,
    rating: 5,
    daysAgo: 420,
  },
  {
    name: "Amalfi Coast",
    country: "Italy",
    category: "beach",
    status: "visited",
    notes:
      "Lemon groves, pastel villages clinging to the cliffs, and a long swim at Marina Grande. Take the ferry between towns instead of the bus — the view from the water is unbeatable.",
    lat: 40.634,
    lng: 14.6027,
    rating: 4,
    daysAgo: 610,
  },
  {
    name: "Mexico City",
    country: "Mexico",
    category: "food",
    status: "visited",
    notes:
      "Tacos al pastor at midnight, breakfast tamales in Roma Norte, and a slow afternoon in the Diego Rivera murals at the Palacio Nacional. Come hungry and stay for the mezcal.",
    lat: 19.4326,
    lng: -99.1332,
    rating: 5,
    daysAgo: 300,
  },
  {
    name: "Lisbon",
    country: "Portugal",
    category: "city",
    status: "visited",
    notes:
      "Tram 28 rattling up to Alfama, pasteis de nata still warm from the oven, and golden-hour views from Miradouro da Senhora do Monte. Seven hills, zero regrets.",
    lat: 38.7223,
    lng: -9.1393,
    rating: 5,
    daysAgo: 180,
  },
  {
    name: "Hanoi",
    country: "Vietnam",
    category: "food",
    status: "visited",
    notes:
      "A bowl of pho on a tiny plastic stool at 6am, egg coffee overlooking Hoan Kiem Lake, and the best banh mi I have ever eaten. The Old Quarter is chaos in the best way.",
    lat: 21.0278,
    lng: 105.8342,
    rating: 4,
    daysAgo: 760,
  },
  {
    name: "Copenhagen",
    country: "Denmark",
    category: "city",
    status: "visited",
    notes:
      "Cycled everywhere, swam in the harbour at Islands Brygge, and ate far too many cardamom buns. Nyhavn is touristy but worth a quick look at sunrise.",
    lat: 55.6761,
    lng: 12.5683,
    rating: 4,
    daysAgo: 250,
  },
  {
    name: "Lofoten Islands",
    country: "Norway",
    category: "mountain",
    status: "planned",
    notes:
      "Booked a red fisherman's cabin in Reine for September. Hoping to hike Reinebringen and catch the northern lights. Bring every warm layer I own.",
    lat: 68.2094,
    lng: 13.6106,
    rating: null,
    daysAgo: 35,
  },
  {
    name: "Banff National Park",
    country: "Canada",
    category: "nature",
    status: "planned",
    notes:
      "Lake Louise at dawn, the Plain of Six Glaciers tea house, and a few days in Jasper. Need to reserve the shuttle early.",
    lat: 51.1784,
    lng: -115.5708,
    rating: null,
    daysAgo: 60,
  },
  {
    name: "Santorini",
    country: "Greece",
    category: "beach",
    status: "planned",
    notes:
      "Saving this one for a late-May trip: Oia before the cruise crowds arrive, a caldera sail, and lazy afternoons on the black-sand beaches.",
    lat: 36.3932,
    lng: 25.4615,
    rating: null,
    daysAgo: 22,
  },
  {
    name: "Ubud",
    country: "Indonesia",
    category: "nature",
    status: "planned",
    notes:
      "Rice terraces in the morning, a cooking class, and the Campuhan Ridge Walk at sunset. Thinking of spending a month working from here.",
    lat: -8.5069,
    lng: 115.2625,
    rating: null,
    daysAgo: 12,
  },
  {
    name: "Chefchaouen",
    country: "Morocco",
    category: "city",
    status: "dreaming",
    notes:
      "The blue pearl of the Rif mountains. I want to get lost in the medina with a film camera and drink mint tea on a rooftop at dusk.",
    lat: 35.1688,
    lng: -5.2636,
    rating: null,
    daysAgo: 140,
  },
  {
    name: "Petra",
    country: "Jordan",
    category: "culture",
    status: "dreaming",
    notes:
      "Walk the Siq at first light and see the Treasury without the crowds. Then hike up to the Monastery and stay for Petra by Night.",
    lat: 30.3285,
    lng: 35.4444,
    rating: null,
    daysAgo: 95,
  },
  {
    name: "Queenstown",
    country: "New Zealand",
    category: "mountain",
    status: "dreaming",
    notes:
      "Jet boats, the Routeburn Track, and a very large burger. The kind of place that deserves a proper three-week road trip.",
    lat: -45.0312,
    lng: 168.6626,
    rating: null,
    daysAgo: 200,
  },
  {
    name: "Patagonia",
    country: "Argentina",
    category: "nature",
    status: "dreaming",
    notes:
      "The granite towers of Torres del Paine and the endless steppe. One day I will do the W trek — slowly, with lots of mate.",
    lat: -50.9423,
    lng: -73.4068,
    rating: null,
    daysAgo: 330,
  },
];

export type { PlaceCategory, PlaceStatus };
