'use strict';
// aq-demarrage.js — dernier script : instantané du document (pour « enregistrer en HTML autonome ») puis `boot()`.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : tous les fichiers précédents
const savedDocument=document.documentElement.cloneNode(true);boot();
