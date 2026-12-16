// Bots für Übungsrunde und zum Auffüllen eines Raums. Ausgedachte Spitznamen.
import type { BotProfil } from './logik/bots';

export const BOT_POOL: { name: string; profil: BotProfil }[] = [
  { name: 'Linus', profil: { wissen: 0.55, denken: 2600, tippen: 150, patzer: 0.2 } },
  { name: 'Jule', profil: { wissen: 0.8, denken: 3100, tippen: 130, patzer: 0.15 } },
  { name: 'Kofi', profil: { wissen: 0.65, denken: 2200, tippen: 170, patzer: 0.25 } },
  { name: 'Paule', profil: { wissen: 0.45, denken: 2900, tippen: 190, patzer: 0.3 } },
  { name: 'Hanna', profil: { wissen: 0.75, denken: 2400, tippen: 120, patzer: 0.15 } },
  { name: 'Mo', profil: { wissen: 0.6, denken: 2000, tippen: 160, patzer: 0.25 } },
  { name: 'Bert', profil: { wissen: 0.5, denken: 3400, tippen: 210, patzer: 0.2 } },
  { name: 'Ayşe', profil: { wissen: 0.7, denken: 2700, tippen: 140, patzer: 0.2 } },
  { name: 'Ole', profil: { wissen: 0.4, denken: 2500, tippen: 180, patzer: 0.3 } },
  { name: 'Rieke', profil: { wissen: 0.85, denken: 3000, tippen: 125, patzer: 0.1 } },
];
