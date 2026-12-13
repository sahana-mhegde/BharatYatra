/**
 * Photos for the homepage slideshow, in order. All from Wikimedia Commons,
 * checked by eye and saved at 1600 x 900 in public/slides/. Most licences
 * require the credit shown under each photo.
 */
export type Slide = {
  src: string;
  title: string;
  /** Where the Travel form plans a trip when this photo is clicked. */
  place: string;
  /** What the place is famous for: pre-fills "Interests" on the Travel form. */
  famousFor: string;
  author: string;
  license: string;
  licenseUrl: string;
  source: string;
};

export const SLIDES: Slide[] = [
  {
    src: "/slides/ram-mandir.jpg",
    place: "Ayodhya",
    famousFor: "Ram Janmabhoomi temple, Hanuman Garhi, Saryu river ghats and aarti, pilgrimage",
    title: "Shri Ram Janmabhoomi Mandir, Ayodhya",
    author: "Prime Minister's Office",
    license: "GODL-India",
    licenseUrl: "https://www.data.gov.in/Godl",
    source: "https://commons.wikimedia.org/wiki/File:Ayodhya_Ram_Mandir_Inauguration_Day_Picture.jpg",
  },
  {
    src: "/slides/varanasi.jpg",
    place: "Varanasi",
    famousFor: "Kashi Vishwanath temple, Ganga Aarti, ghats and boat rides, Sarnath, Banarasi silk, street food",
    title: "Ganga Aarti, Varanasi (Kashi)",
    author: "Rangan Datta Wiki",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Evening_Ganga_Aarti_Assi_Ghat,_Varanasi_5.jpg",
  },
  {
    src: "/slides/kedarnath.jpg",
    place: "Kedarnath",
    famousFor: "Kedarnath temple pilgrimage, Himalayan trek, mountain views",
    title: "Kedarnath Temple, Uttarakhand",
    author: "Shivam Kumar 766",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Kedarnath_Temple_in_Rainy_season.jpg",
  },
  {
    src: "/slides/hampi.jpg",
    place: "Hampi",
    famousFor: "Vijayanagara ruins, Virupaksha and Vittala temples, Stone Chariot, coracle rides, boulder landscapes",
    title: "Stone Chariot, Hampi",
    author: "Sangramgovardhane",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Sunrise_at_the_famous_stone_chariot_at_Hampi.jpg",
  },
  {
    src: "/slides/konark.jpg",
    place: "Konark and Puri",
    famousFor: "Sun Temple architecture, Jagannath Temple in Puri, beaches, Odia food",
    title: "Sun Temple wheel, Konark",
    author: "Subhrajyoti07",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Stone_wheel_engraved_in_the_13th_century_built_Konark_Sun_Temple_in_Orissa,_India.jpg",
  },
  {
    src: "/slides/tirupati.jpg",
    place: "Tirupati",
    famousFor: "Tirumala Venkateswara temple darshan, Tirupati laddu, Kapila Theertham, hill views",
    title: "Tirumala Venkateswara Temple, Tirupati",
    author: "Nikhilb239",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Tirumala_090615.jpg",
  },
  {
    src: "/slides/himalayas.jpg",
    place: "Ladakh and Zanskar",
    famousFor: "mountain passes, monasteries, snow landscapes, adventure",
    title: "The Himalayas, Zanskar Range",
    author: "Timothy A. Gonsalves",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Road_Padum_Zanskar_Range_Jun24_A7CR_00818.jpg",
  },
  {
    src: "/slides/kashmir.jpg",
    place: "Gulmarg and Srinagar, Kashmir",
    famousFor: "Gulmarg gondola and snow, Dal Lake shikara rides, Mughal gardens, Kashmiri food",
    title: "Gulmarg, Kashmir",
    author: "Vikas Panwar",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Gulmarg_-_Jannat_on_Earth.jpg",
  },
  {
    src: "/slides/goa.jpg",
    place: "Goa",
    famousFor: "beaches, Portuguese churches and forts, seafood, water sports",
    title: "Palolem, Goa",
    author: "Vachary",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Rocks_on_Palolem_Beach_South_Goa.jpg",
  },
  {
    src: "/slides/udupi.jpg",
    place: "Udupi",
    famousFor: "Sri Krishna temple, Malpe beach, St. Mary's Island, Udupi food",
    title: "St. Mary's Island, Udupi",
    author: "Nativeplants garden",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:St._mary%27s_island,_Udupi_9.jpg",
  },
  {
    src: "/slides/durga-puja.jpg",
    place: "Kolkata",
    famousFor: "Durga Puja pandals, Victoria Memorial, Howrah Bridge, Bengali sweets and food",
    title: "Durga Puja pandal",
    author: "M_Sarkar",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Idol_of_Goddess_Durga_(Ceremonial_Worship)_02.jpg",
  },
  {
    src: "/slides/tawang.jpg",
    place: "Tawang, Arunachal Pradesh",
    famousFor: "Tawang Monastery, Sela Pass, Himalayan views, Buddhist culture",
    title: "Tawang Monastery, Arunachal Pradesh",
    author: "Vikramjit Kakati",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    source: "https://commons.wikimedia.org/wiki/File:Tawang_Monastery_(Tibetan_Buddhist).jpg",
  },
  {
    src: "/slides/arunachal-hills.jpg",
    place: "Arunachal Pradesh",
    famousFor: "hills and valleys, Ziro valley, tribal culture, nature walks",
    title: "Hills of Arunachal Pradesh",
    author: "Suraj Digrase",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    source: "https://commons.wikimedia.org/wiki/File:Raga_Arunachal_Pradesh_(87846).jpg",
  },
];
