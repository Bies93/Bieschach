export const paths:Record<string,string>={
  storm:'M13.5 1L4 14h6l-.7 9L20 9h-7z',
  turncoat:'M4 7h15l-4-4M20 17H5l4 4M12 8l3 4-3 4-3-4z',
  swap:'M3 5h4c5 0 5 14 10 14h4m-4 3 4-3-4-3M3 19h4c5 0 5-14 10-14h4m-4 3 4-3-4-3',
  wheel:'M22 12a10 10 0 11-20 0 10 10 0 0120 0 M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3 M12 8l3 4-3 4-3-4z',
  spirit:'M12 2C7 2 4 6 4 12l-1 9 5-3 4 4 4-4 5 3-1-9c0-6-3-10-8-10zM8 9l2 2m6-2-2 2',
  king:'M12 1v6m-2.5-3.5h5 M6 18l-3.2-6Q1 5 7 6.7l5 3.9 5-3.9Q23 5 21.2 12L18 18 M6 18q6-2 12 0l1 3H5z M12 11v5',
  queen:'M4 20h16l-2-3H6zM6 17 2 6l6 5 4-8 4 8 6-5-4 11M6 15h12 M2 4v.4 M12 1v.4 M22 4v.4',
  pawn:'M8 9.5Q5 7 7.7 4a5.7 5.7 0 018.6 0Q19 7 16 9.5M7 10h10v2H7zM9 12l-2 6m8-6 2 6M6 18h12l2 3H4z',
  knight:'M5 21h15l-1.6-3H6.5zM7 18c0-4 4-5.7 5.5-8.6l-7 4.1-2.8-2.9L8 4 7 1l4 2Q21 2 18.5 18 M8.7 6.8h.6',
  rook:'M4 3v6l3 2-1 7-2 2v1h16v-1l-2-2-1-7 3-2V3h-4v3h-2V3h-4v3H8V3z M7 11h10M6 18h12',
  bishop:'M12 2c-2 2-6 6-6 9 0 2 1.6 3.8 3.6 4.6M12 2c2 2 6 6 6 9 0 2-1.6 3.8-3.6 4.6M7 16h10v2H7zM7 18l-3 3h16l-3-3M15 5l-4 5',
  close:'M5 5l14 14M19 5 5 19',
  back:'M20 12H3m8-8-8 8 8 8',
  next:'m8 4 8 8-8 8',
  prev:'m16 4-8 8 8 8',
  settings:'M10 2h4l.6 3 2 1 3-1 2 3.6-2.3 2 .3 2.8 2 1.9-2 3.7-3-1-2 1-.6 3h-4l-.6-3-2-1-3 1-2-3.7 2-1.9.3-2.8-2.3-2L4.4 5l3 1 2-1zM16 12a4 4 0 11-8 0 4 4 0 018 0',
  volume:'M3 9h4l5-5v16l-5-5H3z M15 8q4 4 0 8 M18 4q8 8 0 16',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  fullscreen:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  pause:'M8 4h2v16H8zM15 4h2v16h-2z',
  resume:'M6 3v18l15-9z',
  target:'M20 12a8 8 0 11-16 0 8 8 0 0116 0M12 1v7m0 8v7M1 12h7m8 0h7M12 12h.01',
  book:'M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15 M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  sword:'M3 21l6-6m-4-4 8 8M7 13 17 3l5-1-1 5-10 10M2 19l3 3m5-8 6-6',
  crossed:'M3 21l6-6m-4-4 8 8M7 13 17 3l5-1-1 5-10 10 M3 2l4 1 4 4-3 4-5-4z M14 13l7 8m-8-2 6-6',
  shield:'M12 2l9 3v6q0 7-9 11Q3 18 3 11V5zM12 6v12',
  board:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18m6 0V3',
  eye:'M1 12q5-8 11-8t11 8q-5 8-11 8T1 12M16 12a4 4 0 11-8 0 4 4 0 018 0',
  check:'M4 12l5 5 11-11',
  history:'M3.3 7.7a9.3 9.3 0 11-.1 8.3 M3.1 3.6v5.1h5.1 M12 6.7V12l3.9 2.4',
  crown:'M3 5l5 4 4-7 4 7 5-4-2 12H5zM6 20h12M12 10l-2 3 2 2 2-2z',
  wing:'M3 19c4-8 9-11 17-15-1 6-2 9-5 10l-4 .2 3 2c-2 2-4 3-8 2l-3 3 M8 16l7-7',
  star:'m12 2 3.2 6.7L22 12l-6.8 3.2L12 22l-3.1-6.8L2 12l6.9-3.3Z M12 9v6m-3-3h6',
  flag:'M5 22V2m1 1q4-3 8 0t8 0v11q-4 3-8 0t-8 0',
}
export function icon(name:string,cls='') {
  return '<svg class="icon '+cls+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[name]||paths.crown)+'"/></svg>'
}
export function sigil() {
  const arc=Array.from({length:42},(_,i)=>{
    const a=2*Math.PI*i/42
    const p=(r:number)=>[100+r*Math.sin(a),80-r*Math.cos(a)].join(' ')
    return 'M'+p(59)+'L'+p(i%3?63:69)
  }).join('')
  return '<svg class="sigil" viewBox="0 0 200 174" aria-hidden="true"><defs><linearGradient id="stamp" x2="0.35" y2="1"><stop stop-color="#fff5c8"/><stop offset=".43" stop-color="#e6c48a"/><stop offset="1" stop-color="#9f6326"/></linearGradient></defs><g stroke="url(#stamp)" fill="none"><path d="'+arc+'"/><circle cx="100" cy="80" r="52"/><circle cx="100" cy="80" r="55" opacity=".58"/><path stroke-width="2" d="M2 80h37l18 3m86 0 18-3h37M95 50l5-47 5 47m-5 49v70l-6-37v-19h12v19l-6 37" /><path fill="url(#stamp)" stroke="none" d="M43 40l39 35 18-38 18 38 39-35-23 59H66zm21 23 9 28h20L79 82zm72 0-9 28h-20l14-9zm-36-5-9 19 9 12 9-12zM66 103h68l-6 5H72z"/><path stroke-width="1.3" d="M29 80l11-6 11 6-11 6zM149 80l11-6 11 6-11 6zM80 114h40M85 119h30"/></g></svg>'
}
export function rule(){
  return '<div class="rule" aria-hidden="true"><i></i><b></b><i></i></div>'
}
