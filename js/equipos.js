
/* =========================================================================
   TRIVIAS WRESTLING — EQUIPOS.JS
   Base de datos de equipos, tríos y facciones.
   Referencias mediante IDs canónicos de luchadores.
   ========================================================================= */

/* 1. BASE DE DATOS */

export const teams = [

{id: ["Tommaso Ciampa", "Johnny Gargano"],
name: "#DIY", image: "images/teams/diy.webp",
type: "tag", status: "Inactivo",
from: "10/02/2024", to: "28/04/2024"
},
   
{id: ["Grayson Waller", "Austin Theory"],
name: "A-Town Down Under", image: "images/teams/a-town-down-under.webp",
type: "tag", status: "Inactivo",
from: "23/09/2026", to: "30/10/2026"
},
   
{id: ["R-Truth", "The Miz"],
name: "Awesome Truth", image: "images/teams/awesome-truth.webp",
type: "tag", status: "Inactivo",
from: "27/05/2024", to: "27/05/2024"
},

{id: ["Drew McIntyre", "Sheamus"],
name: "Banger Bros", image: "images/teams/banger-bros.webp",
type: "tag", status: "Inactivo",
from: "25/09/2023", to: "27/10/2024"
},

{id: ["Cesaro", "Sheamus"],
name: "The Bar", image: "images/teams/the-bar.webp",
type: "tag", status: "Inactivo",
from: "27/05/2024", to: "27/05/2024"
},

{id: ["Adam Cole", "MJF"],
name: "Better Than You Bay Bay", image: "images/teams/better-than-you-bay-bay.webp",
type: "tag", status: "Inactivo",
from: "13/10/2023", to: "27/05/2024"
},
   
{id: ["Cody Rhodes", "Bryan Danielson", "Jon Moxley", "Finn Balor"], 
name: "Blackpool Combat Club", image: "images/teams/blackpool-combat-club.webp", type: "stable", status: "Activo", timeline:[
{from: "14/06/2023", to: null, members:[
{id: "Cody Rhodes", from: "14/06/2023", to: null},
{id: "Bryan Danielson", from: "14/06/2023", to: null},
{id: "Jon Moxley", from: "14/06/2023", to: null},
{id: "Finn Balor", from: "14/06/2023", to: null}
]}
]},

{id: ["Jacob Fatu", "Zilla Fatu", "Jey Uso", "Roman Reigns", "Sami Zayn", "Solo Sikoa"],
name: "Bloodline", image: "images/teams/bloodline.webp", type: "stable", status: "Activo", timeline:[
{from: "28/08/2023", to: null, members:[
{id: "Jacob Fatu", from: "", to: null},
{id: "Zilla Fatu", from: "", to: null},
{id: "Jey Uso", from: "", to: ""},
{id: "Roman Reigns", from: "", to: ""},
{id: "Sami Zayn", from: "", to: ""},
{id: "Solo Sikoa", from: "", to: ""}
]}
]},

{id: ["Pete Dunne", "Sheamus"],
name: "Brawling Brutes", image: "images/teams/brawling-brutes.webp",
type: "tag", status: "Inactivo",
from: "02/10/2023", to: "26/10/2025"
},

{id: ["Pete Dunne", "Tyler Bate"],
name: "British Strong Style", image: "images/teams/british-strong-style.webp",
type: "tag", status: "Inactivo",
from: "20/10/2023", to: "27/11/2023"
},

{id: ["Cody Rhodes", "Adam Cole", "AJ Styles", "Finn Balor"],
name: "Bullet Club", image: "images/teams/bullet-club.webp", type: "stable", status: "Inactivo", timeline:[
{from: "14/06/2023", to: "20/09/2025", members:[
{id: "Cody Rhodes", from: "", to: ""},
{id: "Adam Cole", from: "", to: ""},
{id: "AJ Styles", from: "", to: ""},
{id: "Finn Balor", from: "", to: ""}
]}
]},

{id: ["Rob Van Dam", "The Sandman"],
name: "ECW Originals", image: "images/teams/ecw-originals.webp",
type: "tag", status: "Inactivo",
from: "27/05/2024", to: "27/05/2024"
},

{id: ["Edge", "Christian"],
name: "Edge & Christian", image: "images/teams/edge-christian.webp",
type: "tag", status: "Inactivo",
from: "14/07/2025", to: "23/08/2025"
},
{id: ["Trick Williams", "Karrion Kross"],
name: "Final Trick", image: "images/teams/final-trick.webp",
type: "tag", status: "Inactivo",
from: "28/06/2025", to: "21/07/2025"
},
{id: ["Bret Hart", "Christian", "Shawn Spears", "Chris Benoit", "Edge"],
name: "Hart Re-Foundation", image: "images/teams/hart-re-foundation.webp", type: "stable", status: "Activo", timeline:[
{from: "20/12/2025", to: null, members:[
{id: "Bret Hart", from: "", to: null},
{id: "Christian", from: "", to: null},
{id: "Shawn Spears", from: "", to: null},
{id: "Chris Benoit", from: "", to: null},
{id: "Edge", from: "", to: ""}
]}
]},
{id: ["Bray Wyatt", "Kane"],
name: "Hell Sicks", image: "images/teams/hell-sicks.webp",
type: "tag", status: "Inactivo",
from: "14/07/2025", to: "14/07/2025"
},
{id: ["Edge", "R-Truth", "Finn Balor", "Damian Priest", "Dominik Mysterio"],
name: "Judgment Day", image: "images/teams/judgment-day.webp", type: "stable", status: "Inactivo", timeline:[
{from: "14/06/2023", to: "22/04/2025", members:[
{id: "Edge", from: "", to: ""},
{id: "R-Truth", from: "", to: ""},
{id: "Finn Balor", from: "", to: ""},
{id: "Damian Priest", from: "", to: ""},
{id: "Dominik Mysterio", from: "", to: ""}
]}
]},

{id: ["Kevin Owens", "Sami Zayn"],
name: "Kevin Owens & Sami Zayn", image: "images/teams/kevin-owens-sami-zayn.webp",
type: "tag", status: "Inactivo",
from: "09/10/2023", to: "09/10/2023"
},
{id: ["Alberto Del Rio", "Wade Barrett"],
name: "League of Nations", image: "images/teams/league-of-nations.webp",
type: "tag", status: "Inactivo",
from: "10/02/2024", to: "20/12/2025"
},
{id: ["Cody Rhodes", "Randy Orton", "Ted DiBiase Jr."],
name: "Legacy", image: "images/teams/legacy.webp", type: "stable", status: "Inactivo", timeline:[
{from: "23/02/2026", to: "26/04/2026", members:[
{id: "Cody Rhodes", from: "", to: ""},
{id: "Randy Orton", from: "", to: ""},
{id: "Ted DiBiase Jr.", from: "", to: ""}
]}
]},
{id: ["Bravo Americano", "El Grande Americano"],
name: "Los Americanos", image: "images/teams/los-americanos.webp",
type: "tag", status: "Activo",
from: "23/08/2026", to: null
},


{id: ["Alberto Del Rio", "Rey Mysterio", "Andrade"], 
name: "LWO", image: "images/teams/lwo.webp", type: "stable", status: "Inactivo", timeline:[
{from: "25/03/2024", to: "27/05/2024", members:[
{id: "Alberto Del Rio", from: "", to: ""},
{id: "Rey Mysterio", from: "", to: ""},
{id: "Andrade", from: "", to: ""}
]}
]},

{id: ["Bron Breakker", "Tommaso Ciampa"],
name: "Nexus", image: "images/teams/nexus.webp",
type: "tag", status: "Inactivo",
from: "20/05/2024", to: "22/04/2025"
},
{id: ["Psycho Clown", "Santos Escobar"],
name: "Psycho Clown & Santos Escobar", image: "images/teams/psycho-clown-santos-escobar.webp",
type: "tag", status: "Activo",
from: "23/09/2026", to: null
},
{id: ["Rey Mysterio", "Batista"],
name: "Rey Mysterio & Batista", image: "images/teams/rey-mysterio-batista.webp",
type: "tag", status: "Inactivo",
from: "22/04/2025", to: "09/02/2026"
},
{id: ["Randy Orton", "Christian"],
name: "RK-Brood", image: "images/teams/rk-brood.webp",
type: "tag", status: "Inactivo",
from: "22/04/2025", to: "22/04/2025"
},
{id: ["Roman Reigns", "Seth Rollins"],
name: "Shield", image: "images/teams/shield.webp",
type: "tag", status: "Inactivo",
from: "14/06/2023", to: "14/06/2023"
},
{id: ["Adam Cole", "Bret Hart", "Jey Uso", "AJ Styles", "MJF", "Bron Breakker", "Tama Tonga", "Kyle O'Reilly", "Roderick Strong"],
name: "Undisputed Era", image: "images/teams/undisputed-era.webp", type: "stable", status: "Inactivo", timeline:[
{from: "25/03/2024", to: "23/08/2025", members:[
{id: "Adam Cole", from: "", to: ""},
{id: "Bret Hart", from: "", to: ""},
{id: "Jey Uso", from: "", to: ""},
{id: "AJ Styles", from: "", to: ""},
{id: "MJF", from: "", to: ""},
{id: "Bron Breakker", from: "", to: ""},
{id: "Tama Tonga", from: "", to: ""},
{id: "Kyle O'Reilly", from: "", to: ""},
{id: "Roderick Strong", from: "", to: ""}
]}
]},
{id: ["Jey Uso", "Jimmy Uso"],
name: "Usos", image: "images/teams/usos.webp",
type: "tag", status: "Inactivo",
from: "27/10/2024", to: "13/12/2024"
},
{id: ["Bron Breakker", "Seth Rollins", "Trick Williams", "Buddy Murphy"],
name: "Vision", image: "images/teams/vision.webp", type: "stable", status: "Activo", timeline:[
{from: "16/09/2025", to: null, members:[
{id: "Bron Breakker", from: "", to: null},
{id: "Seth Rollins", from: "", to: null},
{id: "Trick Williams", from: "", to: null},
{id: "Buddy Murphy", from: "", to: null}
]}
]},
{id: ["Leon Slater", "Je'Von Evans"],
name: "Young OGs", image: "images/teams/young-ogs.webp",
type: "tag", status: "Inactivo",
from: "21/06/2026", to: "21/06/2026"
},

];
