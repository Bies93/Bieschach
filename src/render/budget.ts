/** Start older integrated GPUs near their sustained full-HD scale. Keep
 * a native image on small boards. The user-selected high modes bypass it. */
export function initialPixels(chip:string){
  if(/swiftshader/i.test(chip))return 680000
  if(/Intel.*(?:UHD|HD) Graphics (?:6[0-3]\d|5\d\d)\b/i.test(chip))return 1200000
  return /Intel.*(?:UHD|HD Graphics)/i.test(chip)?1385000:2359000
}

/** A resize can stall an integrated GPU. Count sustained pressure, not a
 * single effects burst. Increasing detail takes a longer run of spare time
 * and is deferred during camera moves. The independent HUD stays native. */
export class FrameBudget {
  private average=0
  private slow=0
  private easy=0
  private last=0
  reset(now:number) {
    this.average=0;this.last=now;this.slow=0;this.easy=0
  }
  choose(mean:number,ratio:number,now:number,quiet:boolean,pixels:number,maxPixels:number,dpr:number){
    this.average=this.average?.63*this.average+.37*mean:mean
    // Reserve a small margin over 25 fps for the first move after a pause.
    // The sample window removes outliers, so 26 fps here can be 24 in play.
    const softLimit=1/26.25
    this.slow=mean>softLimit?this.slow+1:Math.max(0,this.slow-1)
    this.easy=mean<.029?this.easy+1:Math.max(0,this.easy-2)
    const min=Math.min(.83,Math.max(.434,Math.sqrt(445000/pixels)))
    const max=Math.min(1.25,dpr,Math.sqrt(maxPixels*1.41/pixels))
    const elapsed=now-this.last
    const struggling=mean>.058&&this.slow>=2
    if(ratio>min+.035&&(
      struggling&&elapsed>2100||
      elapsed>5100&&this.average>softLimit&&this.slow>=3&&(quiet||this.slow>=6&&this.average>.044)
    ))return Math.max(min,ratio*(struggling?.84:this.average>.0402?.915:.95))
    if(quiet&&elapsed>11400&&ratio<max-.025&&this.easy>=6&&this.average<.0284)
      return Math.min(max,ratio*1.073)
    return ratio
  }
}
