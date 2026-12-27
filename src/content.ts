import {bonusNames,coord,roles,type Entry,type Bonus,type Difficulty,type Mode,type Reason,type Role} from './engine/model'
import {finaleCount} from './engine/battle'

export const modes:Record<Mode,string>={company:'Letztes Banner',custom:'Einzelgefecht'}
export const stages=[
  {name:'Der Frostpass',site:'Hochwacht',art:'pass'},
  {name:'Die stumme Flut',site:'Nebelfjord',art:'fjord'},
  {name:'Der Aschenthron',site:'Sonnenbruch',art:'pyre'}
]
export const difficulty:Record<Difficulty,{name:string;hint:string}>={
  squire:{name:'Knappe',hint:'Onyx macht öfter Fehler. Bei der Auswahl siehst du die aktuellen Angriffe.'},
  knight:{name:'Ritter',hint:'Onyx plant mehrere Züge voraus. Du liest die Stellung selbst.'},
  lord:{name:'Feldherr',hint:'Onyx rechnet tiefer und nutzt Lücken in deiner Deckung.'}
}
export const arsenal:Record<Role,{title:string;weapon:string;move:string;lore:string}>={
  pawn:{title:'Der Vorposten',weapon:'Armbrust',move:'Zieht ein Feld gerade vorwärts, beim ersten Zug auch zwei. Schlägt schräg nach vorn.',lore:'In der ersten Reihe trägt jeder einen Bolzen aus dem Erz seiner Heimat.'},
  knight:{title:'Der Sturmreiter',weapon:'Sturmlanze',move:'Springt zwei Felder in eine Richtung und eines zur Seite. Überspringt dabei andere Figuren.',lore:'Unter den Hufen seiner Stute klingt das schwarze Glas der Brücke wie Eis.'},
  rook:{title:'Die Bastion',weapon:'Bombarde',move:'Zieht beliebig weit geradeaus oder seitwärts, bis eine Figur den Weg versperrt.',lore:'Die Schilde der alten Brückenwache tragen noch die Kerben der ersten Belagerung.'},
  bishop:{title:'Der Runenhüter',weapon:'Sternenstab',move:'Zieht diagonal über freie Felder. Er bleibt die ganze Partie auf derselben Feldfarbe.',lore:'Einst zählte er die Sterne über Nevenheim. Heute bannt er ihr Licht in Glas.'},
  queen:{title:'Die Sonnenklinge',weapon:'Dämmerlicht',move:'Zieht beliebig weit waagerecht, senkrecht oder diagonal über freie Felder.',lore:'Den Eid auf die Sonne sprach sie vor der Finsternis. Ihre Klingen brennen noch.'},
  king:{title:'Der Bannerherr',weapon:'Königslanze',move:'Zieht ein Feld in jede Richtung. Bei der Rochade zieht er mit einem seiner Türme.',lore:'Zwei Brüder teilten einst diesen Thron. Jetzt steht zwischen ihnen eine Brücke.'}
}
export const reasons:Record<Reason,string>={
  annihilation:'Das letzte gegnerische Banner ist gefallen.',
  blockade:'Das unterlegene Heer hat keinen möglichen Zug mehr.',
  mate:'Schachmatt',
  stalemate:'Patt. Der König steht sicher, doch kein Zug ist mehr möglich.',
  material:'Mit den verbliebenen Figuren ist kein Matt mehr möglich.',
  repetition:'Dieselbe Stellung ist zum dritten Mal entstanden.',
  fifty:'50 Züge je Seite ohne Bauernzug oder Schlag.'
}
export function bonusText(b:NonNullable<Entry['bonus']>){
  if(b.target===null)return bonusNames[b.kind]+' ausgelassen'
  const who=b.role?roles[b.role]+' ':''
  return bonusNames[b.kind]+' · '+who+coord(b.target)+(b.hit===false?' verfehlt':b.hit?' getroffen':'')
}
export const bonusIcons:Record<Bonus,string>={shot:'target',ward:'shield',recall:'spirit'}
export const guide=[
  {name:'Partie',icon:'board',lines:[
    ['Letztes Banner','Schlage die letzte Figur von Onyx oder blockiere alle gegnerischen Züge. Der König ist schlagbar. Ohne ihn kämpfst du weiter, kannst aber keine Schildwacht mehr erhalten. Du darfst deinen König in Gefahr ziehen.'],
    ['Einzelgefecht','Klassisches Schach ohne Boni. Setze den König matt. Dein König darf nach einem Zug nie im Schach stehen. Hat eine Seite keinen Zug und steht nicht im Schach, ist es Patt.'],
    ['Ziehen','Du spielst Elfenbein. Wähle eine Figur und dann ihr Zielfeld. Du kannst sie auch ziehen und ablegen. Ein zweiter Klick auf die Figur hebt die Auswahl auf.'],
    ['Remis','Steht dieselbe Stellung zum dritten Mal auf dem Brett oder spielen beide Seiten 50 Züge ohne Schlag und ohne Bauernzug, endet die Partie automatisch remis. Im Einzelgefecht gilt das auch bei unzureichendem Material.']
  ]},
  {name:'Boni',icon:'star',lines:[
    ['Eine Chance nach dem Zug','Nur im Letzten Banner. Ab Runde zwei kann die gezogene Figur einen Bonus erhalten. Mit materiellem Rückstand steigt die Chance leicht. Nach einem Angebot bleibt dein nächster Zug immer ohne Bonus. Du kannst jedes Angebot auslassen.'],
    ['Freischuss','Nach einem Zug ohne Schlag kannst du einmal auf einen Bauern, Läufer oder Springer mit freier Sicht schießen. Die Reichweite beträgt drei Felder. Im Finale mit höchstens '+finaleCount+' Figuren auf dem Brett sind alle Figuren mögliche Ziele.'],
    ['Schildwacht','Schütze eine benachbarte eigene Figur vor Schlägen und Schüssen bis zu deinem nächsten Zug. Du kannst dem Gegner dadurch nie den letzten Zug nehmen.'],
    ['Rückruf','Bei materiellem Rückstand kannst du einmal pro Partie einen geschlagenen Bauern neben der gezogenen Figur aufstellen. Die erste und letzte Reihe bleiben frei. Der Bauer hat keinen Doppelschritt mehr.']
  ]},
  {name:'Schach',icon:'knight',lines:[
    ['Rochade','Ziehe den König zwei Felder zum Turm. Beide müssen noch ungezogen und der Weg frei sein. Auf dem Startfeld, dem überquerten Feld und dem Zielfeld darf kein gegnerischer Angriff liegen.'],
    ['En passant','Landet ein gegnerischer Bauer durch seinen Doppelschritt neben deinem Bauern, darfst du ihn im direkt folgenden Zug auf dem übersprungenen Feld schlagen.'],
    ['Umwandlung','Erreicht ein Bauer die letzte Reihe, wählst du Dame, Turm, Läufer oder Springer. Die Verwandlung gehört zum Zug.'],
    ['Knappe','Nur auf dieser Stufe siehst du erlaubte Zielfelder und die aktuellen Angriffe der gewählten Figur oder auf sie. Unter Einstellungen kannst du die Linien oder alle Hilfen abschalten.']
  ]},
  {name:'Steuerung',icon:'eye',lines:[
    ['Taktikbrett','Klicke oder tippe auf ein Feld. Mit den Pfeiltasten bewegst du den Feldrahmen, mit Eingabe wählst du aus. Esc hebt die Auswahl auf oder öffnet die Pause.'],
    ['Bonus','Wähle eines der markierten Ziele. Mit „Auslassen“ oder der Leertaste gibst du direkt an Onyx ab. Für Boni gibt es kein Zeitlimit.'],
    ['Freischuss','Wähle ein Ziel auf dem Brett. Die Kamera wechselt zur gezogenen Figur. Klicke oder tippe im Visier auf den Gegner. Halte die rechte Maustaste oder drücke Z zum Vergrößern. Mit den Pfeiltasten und Eingabe kannst du auch per Tastatur zielen und schießen. Esc bringt dich zur Zielwahl zurück.'],
    ['Spielstand','Deine Partie wird nach jeder Aktion in diesem Browser gesichert. Unter Einstellungen kannst du eine Datei speichern und im Hauptmenü wieder laden.']
  ]}
]
