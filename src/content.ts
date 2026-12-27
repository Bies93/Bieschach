import {bonusNames,coord,roles,type Entry,type Bonus,type Difficulty,type Mode,type Reason,type Role,type Sign,type Twist} from './engine/model'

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
export const signs:Record<Sign,{name:string;icon:string;tone:string;copy:string;brief:string}>={
  crown:{name:'Krönung',icon:'crown',tone:'#ffdc80',copy:'Ein zufälliger eigener Bauer steigt auf.',brief:'Ein eigener Bauer steigt auf.'},
  turncoat:{name:'Überläufer',icon:'turncoat',tone:'#6bffd2',copy:'Ein gegnerischer Bauer wechselt zu dir.',brief:'Du gewinnst einen fremden Bauern.'},
  storm:{name:'Blitzschlag',icon:'storm',tone:'#8decff',copy:'Der Blitz trifft einen feindlichen Bauern, Läufer oder Springer.',brief:'Ein leichter Gegner fällt.'},
  swap:{name:'Maskenball',icon:'swap',tone:'#d7afff',copy:'Zwei zufällige Gegner tauschen die Plätze.',brief:'Zwei Gegner tauschen Plätze.'}
}
export const resultTitle={hit:'Treffer',block:'Abgewehrt',counter:'Konter',miss:'Daneben'}
export function bonusText(b:NonNullable<Entry['bonus']>,long=false){
  const names=b.legacy?{shot:'Freischuss',ward:'Schildwacht',recall:'Rückruf'}:bonusNames
  if(b.target===null)return b.legacy?names[b.kind]+' ausgelassen':'Manöver aufgespart'
  const who=b.role?roles[b.role]+' ':''
  const where=who+coord(b.target)
  if(!b.result)return names[b.kind]+' · '+where+(b.hit===false?' verfehlt':b.hit?' getroffen':'')
  const detail=long&&b.roll?' · '+(b.head?'Kopf':'Körper')+' · '+b.chance+' % Treffer · Wurf '+b.roll+'/100':''
  return (b.result==='counter'?where+' kontert':b.result==='block'?where+' wehrt ab':
    where+(b.result==='miss'?' verfehlt':' getroffen'))+detail
}
export function runeText(e:Twist){
  const p=e.piece,q=e.other
  const text=roles[p.role]+' '+coord(p.sq)
  if(e.kind==='crown')return text+' wird '+roles[e.role!]
  if(e.kind==='storm')return text+' vom Blitz getroffen'
  if(e.kind==='turncoat')return text+' wechselt die Seite'
  return text+' ↔ '+roles[q!.role]+' '+coord(q!.sq)
}
export const bonusIcons:Record<Bonus,string>={shot:'target',ward:'shield',recall:'spirit'}
export const guide=[
  {name:'Partie',icon:'board',lines:[
    ['Letztes Banner','Schlage die letzte Figur von Onyx oder blockiere alle gegnerischen Züge. Der König ist schlagbar. Ohne ihn kämpfst du weiter. Dein Schild reicht dann nur noch ein Feld weit. Du darfst deinen König in Gefahr ziehen.'],
    ['Einzelgefecht','Klassisches Schach ohne Boni. Setze den König matt. Dein König darf nach einem Zug nie im Schach stehen. Hat eine Seite keinen Zug und steht nicht im Schach, ist es Patt.'],
    ['Ziehen','Du spielst Elfenbein. Wähle eine Figur und dann ihr Zielfeld. Du kannst sie auch ziehen und ablegen. Ein zweiter Klick auf die Figur hebt die Auswahl auf.'],
    ['Remis','Steht dieselbe Stellung zum dritten Mal auf dem Brett oder spielen beide Seiten 50 Züge ohne Schlag und ohne Bauernzug, endet die Partie automatisch remis. Im Einzelgefecht gilt das auch bei unzureichendem Material.']
  ]},
  {name:'Manöver',icon:'target',lines:[
    ['Die drei Rauten','Du startest mit einer Ladung. Jeder eigene Zug füllt eine weitere Raute. Mit drei Rauten darf die gezogene Figur ein Duell beginnen oder einen Schild vergeben, sofern ein Ziel in Reichweite ist. Beides kostet alle drei Rauten. „Aufsparen“ kostet nichts.'],
    ['Duell','Nur nach einem Zug ohne Schlag, mit freier Sicht bis zu drei Felder weit. Triff im Visier. Dann entscheidet der Wurf zwischen Treffer, Block und tödlichem Konter. Ein Fehlschuss ins Leere kostet die Ladung.'],
    ['Deine Chancen','Auf ein, zwei oder drei Felder hast du 75, 65 oder 55 % Trefferchance. Gegen Turm, Dame und König sinkt sie um 15 Punkte. Ein Kopftreffer verschiebt 10 Punkte vom Konter zum Treffer. Ein Block hat immer 15 %.'],
    ['Schild','Schütze eine andere eigene Figur bis zum nächsten Zug vor Schlägen, Schüssen und feindlichen Runen. Die Reichweite beträgt zwei Felder, ohne König eins. Eine Figur bleibt angreifbar, wenn ihre Gefangennahme der einzige erlaubte Zug wäre.'],
    ['Aufgebot','Liegst du vor dem Zug mindestens fünf Punkte zurück, kannst du einmal pro Partie auf dem verlassenen Feld eine gefallene Figur außer dem König zurückrufen. Die Rolle wird neu gewürfelt. Springer und Läufer haben je 35 %, der Turm 20 % und die Dame 10 %. Die Ladung bleibt.'],
    ['Figurenwert','Bauer 1 · Springer 3,2 · Läufer 3,3 · König 4 · Turm 5 · Dame 9. Beide Seiten spielen nach denselben Regeln.']
  ]},
  {name:'Runen',icon:'star',lines:[
    ['Ein Feld für beide','Ab Runde drei kann eine Rune erscheinen. Wer das Feld zuerst mit einem normalen Zug ohne Schlag betritt, löst die Magie anstelle eines Manövers aus. Die Ladung bleibt. Nach vier Zügen beider Seiten zusammen erlischt die Rune.'],
    ['Krönung','Ein eigener Bauer wird zufällig zum Springer, Läufer, Turm oder zur Dame. Es gelten die Chancen des Aufgebots.'],
    ['Überläufer','Ein zufälliger Bauer der Gegenseite bleibt auf seinem Feld und kämpft von nun an für dich. Seine Zugrichtung kehrt sich um.'],
    ['Blitzschlag','Der Blitz fällt auf einen zufälligen gegnerischen Bauern, Läufer oder Springer.'],
    ['Maskenball','Zwei gegnerische Figuren verschiedener Art tauschen die Plätze. Könige und geschützte Figuren sind sicher. Ohne passendes Ziel bleibt die Magie aus.']
  ]},
  {name:'Schach',icon:'knight',lines:[
    ['Rochade','Lang zieht Weiß Ke1–c1 und Ta1–d1. Auch b1 muss frei sein. Kurz zieht Weiß Ke1–g1 und Th1–f1. Für Schwarz gilt Reihe 8. Beide Figuren müssen ungezogen sein, der Weg frei und alle drei Königsfelder sicher.'],
    ['En passant','Landet ein gegnerischer Bauer durch seinen Doppelschritt neben deinem Bauern, darfst du ihn im direkt folgenden Zug auf dem übersprungenen Feld schlagen.'],
    ['Umwandlung','Erreicht ein Bauer die letzte Reihe, wählst du Dame, Turm, Läufer oder Springer. Die Verwandlung gehört zum Zug.'],
    ['Knappe','Nur auf dieser Stufe siehst du erlaubte Zielfelder und die aktuellen Angriffe der gewählten Figur oder auf sie. Unter Einstellungen kannst du die Linien oder alle Hilfen abschalten.']
  ]},
  {name:'Steuerung',icon:'eye',lines:[
    ['Taktikbrett','Klicke oder tippe auf ein Feld. Mit den Pfeiltasten bewegst du den Feldrahmen, mit Eingabe wählst du aus. Esc hebt die Auswahl auf oder öffnet die Pause.'],
    ['Manöver','Wähle Duell, Schild oder Aufgebot per Klick oder mit 1, 2, 3. Tippe auf ein markiertes Feld. Mit „Aufsparen“ oder der Leertaste gibst du ab. Es gibt kein Zeitlimit.'],
    ['Im Visier','Klicke oder tippe auf den gewählten Gegner. Halte die rechte Maustaste oder drücke Z zum Vergrößern. Auch Pfeiltasten und Eingabe funktionieren. Esc führt ohne Kosten zur Zielwahl zurück.'],
    ['Chronik','Mit L siehst du die Züge, Runen und Würfe. Niedrige Zahlen bedeuten Treffer, dann folgt der Bereich für den Block, hohe Zahlen bedeuten Konter. Die Spielregeln erreichst du mit H.'],
    ['Spielstand','Deine Partie wird nach jeder Aktion in diesem Browser gesichert. Unter Einstellungen kannst du eine Datei speichern und im Hauptmenü wieder laden.']
  ]}
]
