import fs from "fs";
import path from "path"; // Assurez-vous d'importer 'path'

// On dit à l'app de chercher un dossier de données fourni par Render, 
// sinon d'utiliser le dossier local ('.')
const DATA_DIR = process.env.DATA_PATH || ".";
const DATA_FILE = path.join(DATA_DIR, "data.json");
const DATA_FILE_TMP = path.join(DATA_DIR, "data.json.tmp");

// L'unique source de vérité.
let data = {
  users: {},
  market: {}
};

/**
 * Sauvegarde l'état actuel (utilisateurs + marché) de manière atomique.
 */
export function save() {
  try {
    // 1. Écrit dans le fichier temporaire
    fs.writeFileSync(DATA_FILE_TMP, JSON.stringify(data, null, 2));
    
    // 2. Si l'écriture réussit, renomme le fichier temporaire pour écraser l'ancien
    // C'est une opération atomique et instantanée.
    fs.renameSync(DATA_FILE_TMP, DATA_FILE);
    
  } catch (e) {
    console.error("ERREUR CRITIQUE LORS DE LA SAUVEGARDE:", e);
    // Si ça échoue (disque plein ?), on essaie de supprimer le .tmp pour éviter les problèmes
    try {
      if (fs.existsSync(DATA_FILE_TMP)) {
        fs.unlinkSync(DATA_FILE_TMP);
      }
    } catch (unlinkError) {
      console.error("Erreur en supprimant le .tmp corrompu:", unlinkError);
    }
  }
}

/**
 * Charge les données depuis data.json au démarrage (Version Atomique et Sécurisée)
 */
export function load() {
  let raw = null;
  let sourceFile = null;

  // 1. Tente de lire le fichier principal 'data.json'
  if (fs.existsSync(DATA_FILE)) {
    try {
      raw = fs.readFileSync(DATA_FILE, "utf8");
      if (raw.trim() === "") {
        console.warn("'data.json' est vide. Vérification du fichier de restauration...");
        raw = null; // Traite-le comme corrompu
      } else {
        sourceFile = DATA_FILE;
      }
    } catch (e) {
      console.warn(`'data.json' n'a pas pu être lu (${e.message}). Vérification du fichier de restauration...`);
      raw = null;
    }
  }

  // 2. Si 'data.json' a échoué, tente de lire le fichier temporaire 'data.json.tmp'
  // (Cela signifie que le serveur a crashé PENDANT le fs.renameSync)
  if (!raw && fs.existsSync(DATA_FILE_TMP)) {
     console.warn("Restauration depuis 'data.json.tmp' (le serveur a dû crasher pendant une sauvegarde)...");
     try {
        raw = fs.readFileSync(DATA_FILE_TMP, "utf8");
        if (raw.trim() === "") {
          console.error("'data.json.tmp' est aussi vide. Impossible de restaurer.");
          raw = null;
        } else {
          sourceFile = DATA_FILE_TMP;
        }
     } catch (e) {
        console.error(`'data.json.tmp' n'a pas pu être lu (${e.message}).`);
        raw = null;
     }
  }

  // 3. Si on a réussi à lire l'un des deux fichiers
  if (raw) {
    try {
      const parsedData = JSON.parse(raw);
      // On fusionne les données lues
      Object.assign(data, {
          users: parsedData.users || {},
          market: parsedData.market || {}
      });
      console.log(`Données (utilisateurs et marché) chargées avec succès depuis ${sourceFile}.`);
      
      // Si on a chargé depuis .tmp, on fait le 'save' que le crash a empêché
      if (sourceFile === DATA_FILE_TMP) {
        console.log("Finalisation de la restauration...");
        save(); // Cela va renommer le .tmp en .json proprement
      }
      return; // Terminé
      
    } catch (parseError) {
      console.error("ERREUR CRITIQUE: 'data.json' (ou .tmp) est corrompu et n'a pas pu être lu (parse error).");
      // C'est le seul cas où on repart de zéro.
    }
  }
  
  // 4. Si AUCUN fichier n'existe ou si tout est corrompu -> Nouvelle installation
  console.log("Aucun fichier de données valide trouvé. Création d'un nouveau 'data.json'...");
  save(); // Sauvegarde la structure vide { users: {}, market: {} } pour créer le fichier
}

/**
 * Donne accès à l'unique objet 'data'
 */
export function getData() {
  return data;
}