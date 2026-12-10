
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
   
{id: ["Cody Rhodes", "Bryan Danielson", "Jon Moxley", "Finn Balor"], 
name: "Blackpool Combat Club", image: "images/teams/blackpool-combat-club.webp", type: "stable", status: "Activo", timeline:[
{from: "14/06/2023", to: null, members:[
{id: "Cody Rhodes", from: "14/06/2023", to: null},
{id: "Bryan Danielson", from: "14/06/2023", to: null},
{id: "Jon Moxley", from: "14/06/2023", to: null},
{id: "Finn Balor", from: "14/06/2023", to: null}
]}
]},

{id: ["Alberto Del Rio", "Rey Mysterio", "Andrade"], 
name: "LWO", image: "images/teams/lwo.webp", type: "stable", status: "Inactivo", timeline:[
{from: "25/03/2024", to: "27/05/2024", members:[
{id: "Alberto Del Rio", from: "", to: ""},
{id: "Rey Mysterio", from: "", to: ""},
{id: "Andrade", from: "", to: ""}
]}
]},

];
