// Offsets in the mastered German dialogue track, in seconds.
// Rebuild with python tools/soundtrack.py --mix.
export const dialogue={
  ivoryPass:["ivory", 0, 5.9, "Majestät. Seht Ihr die Kerbe im Helm? Das ist Euer Bruder."],
  ivoryFjord:["ivory", 6.15, 8.2, "Hört Ihr das? Das sind die Glocken von Nevenheim. Die Stadt liegt seit hundert Jahren unter dem Eis."],
  ivoryPyre:["ivory", 14.6, 5.8, "Das Feuer folgt der Krone. Legt sie ab, solange es noch geht!"],
  ivoryLight:["ivory", 20.65, 7.7, "Als die Sonne zurückkehrte, stand auf dem Pass zum ersten Mal seit hundert Jahren kein einziger König."],
  ivoryBanner:["ivory", 28.6, 4.7, "Wenn die Krone fällt, tragen wir das Banner weiter."],
  ivoryGuard:["ivory", 33.55, 5.2, "Zwei Türme schützen den König. Im Nahkampf helfen sie ihm wenig."],
  ivoryTrial:["ivory", 39.0, 6.2, "Die letzten Familien sind noch im Pass. Zehn Runden müssen wir ihnen verschaffen."],
  ivoryAssault:["ivory", 45.45, 1.305, "Auf die Mauer!"],
  ivoryHold:["ivory", 47.005, 3.3, "Nehmt das Banner! Wir stehen noch!"],
  ivoryOpen:["ivory", 50.555, 3.8, "Der letzte Turm ist gefallen. Freie Schussbahn!"],
  ivoryThreat:["ivory", 54.605, 2.5, "Majestät, in Deckung!"],
  ivoryFork:["ivory", 57.355, 3.0, "Zwei mit einem Schuss!"],
  ivoryEcho:["ivory", 60.605, 3.9, "Er hat die Seite gewechselt. Er kämpft für uns."],
  ivoryShield:["ivory", 64.755, 2.8, "Kein einziger kam durch."],
  ivoryDusk:["ivory", 67.805, 4.1, "Weg vom Rand! In die Mitte, schnell!"],
  ivoryReturn:["ivory", 72.155, 3.1, "Die Gefallenen kehren zurück!"],
  ivoryWon:["ivory", 75.505, 4.0, "Die Brücke gehört uns, Majestät."],
  onyxPass:["onyx", 79.755, 6.5, "Weißt du noch, wie wir hier saßen und Schach spielten? Du hast mich nie gewinnen lassen."],
  onyxWarning:["onyx", 86.505, 5.7, "Wenn du die Sonne weckst, Bruder, weckst du auch das Feuer."],
  onyxFjord:["onyx", 92.455, 5.085, "Ich höre sie jede Nacht. Damals habe ich den Himmel geschlossen."],
  onyxPyre:["onyx", 97.79, 6.1, "Ich habe es versucht. Sie lässt mich nicht los. Du musst sie mir nehmen."],
  onyxMercy:["onyx", 104.14, 5.9, "Leg deine Krone neben meine. Bitte. Lass uns nach Hause gehen."],
  onyxCheck:["onyx", 110.29, 1.058, "Schach!"],
} as const
export type Line=keyof typeof dialogue
