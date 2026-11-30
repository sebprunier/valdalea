import { ALL_ACTIONS, ALL_BADGES, ALL_SITUATIONS, CHAPTERS, GRANTS } from './content/chapitres';
import { DOCUMENT_IDS, earnedIn } from './content/documents';
import { PROLOGUE } from './content/prologue';
import type { LoadContext } from './core/save';
import { PLAYER_RADIUS } from './game/constants';
import type { WalkGrid } from './world/grid';
import { RISK_IDS, type Commune } from './world/model';

/**
 * Ce que le jeu sait de lui-même au moment de reprendre une partie : les lieux, les gestes, les chapitres, les
 * badges et les documents qui existent. Partagé par le jeu et par les tests, qui reprennent les sauvegardes des
 * versions publiées exactement comme le jeu le ferait.
 */
export function saveContext(commune: Commune, grid: WalkGrid): LoadContext {
  return {
    placeIds: new Set(commune.places.map((place) => place.id)),
    actionIds: new Set(ALL_ACTIONS.map((action) => action.id)),
    chapterIds: new Set(CHAPTERS.filter((chapter) => chapter.playable).map((chapter) => chapter.id)),
    legacy: { chapterId: 'automne', prologue: PROLOGUE.map((action) => action.id) },
    situationChoices: new Map(ALL_SITUATIONS.map((situation) => [situation.id, new Set(situation.choices.map((choice) => choice.id))])),
    badgeIds: new Set(ALL_BADGES.map((badge) => badge.id)),
    grants: GRANTS,
    documents: { ids: DOCUMENT_IDS, earnedIn },
    riskIds: new Set(RISK_IDS),
    isFree: (pos) => grid.circleFree(pos.x, pos.y, PLAYER_RADIUS),
    spawn: commune.spawn,
  };
}
