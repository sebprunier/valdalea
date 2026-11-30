import colette from '../assets/portraits/colette.webp';
import directrice from '../assets/portraits/directrice.webp';
import gerant from '../assets/portraits/gerant.webp';
import ines from '../assets/portraits/ines.webp';
import jeanne from '../assets/portraits/jeanne.webp';
import karim from '../assets/portraits/karim.webp';
import lucien from '../assets/portraits/lucien.webp';
import maire from '../assets/portraits/maire.webp';
import malo from '../assets/portraits/malo.webp';
import nadia from '../assets/portraits/nadia.webp';

/**
 * Les personnages de Val-d'Aléa, et leur portrait.
 *
 * Fiction : les personnages sont inventés, et leurs portraits ont été créés avec
 * ChatGPT d'après une planche de référence commune. Ils ne portent aucune consigne.
 *
 * Où se montre un portrait : la fiche du lieu où vit ou travaille le personnage,
 * hors de l'alerte (pendant l'alerte, chacun n'est plus forcément chez lui) ; le
 * résultat d'un geste fait avec lui, préparation et alerte comprises ; la mission
 * que confie le maire. Jamais dans les décisions de crise, le dénouement ni le
 * bilan : un visage souriant n'y a pas sa place.
 */

export const CHARACTER_IDS = ['maire', 'jeanne', 'lucien', 'directrice', 'gerant', 'nadia', 'ines', 'colette', 'malo', 'karim'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export interface Character {
  id: CharacterId;
  /** Tel que le jeu le nomme : un prénom, ou sa fonction. */
  name: string;
  /** Qui il est, en quelques mots, sous son nom. */
  role: string;
  /** Adresse du portrait, carré, à afficher dans un cercle. */
  portrait: string;
  /** Lieux où on le rencontre : leur fiche le présente. */
  places: string[];
}

export const CHARACTERS: Record<CharacterId, Character> = {
  maire: { id: 'maire', name: 'Le maire', role: "Maire de Val-d'Aléa", portrait: maire, places: ['mairie'] },
  jeanne: { id: 'jeanne', name: 'Jeanne', role: 'Votre voisine, 84 ans', portrait: jeanne, places: ['jeanne'] },
  lucien: { id: 'lucien', name: 'Lucien', role: '82 ans, il vit ici depuis quarante ans', portrait: lucien, places: ['lucien'] },
  directrice: { id: 'directrice', name: 'La directrice', role: "Elle dirige l'école élémentaire", portrait: directrice, places: ['ecole'] },
  gerant: { id: 'gerant', name: 'Le gérant', role: 'Il tient le camping municipal', portrait: gerant, places: ['camping'] },
  nadia: { id: 'nadia', name: 'Nadia', role: 'Elle habite le hameau', portrait: nadia, places: ['brandes'] },
  ines: { id: 'ines', name: 'Inès', role: 'Elle vit ici avec sa famille', portrait: ines, places: ['ines'] },
  colette: { id: 'colette', name: 'Colette', role: "La mère d'Inès", portrait: colette, places: ['ines'] },
  malo: { id: 'malo', name: 'Malo', role: "Le fils d'Inès, écolier", portrait: malo, places: ['ines'] },
  karim: { id: 'karim', name: 'Karim', role: "Le mari d'Inès, il travaille à l'usine", portrait: karim, places: ['ines'] },
};

/** Les personnages qu'on rencontre dans un lieu, dans l'ordre où le jeu les présente. */
export function charactersAt(placeId: string): Character[] {
  return CHARACTER_IDS.map((id) => CHARACTERS[id]).filter((character) => character.places.includes(placeId));
}
