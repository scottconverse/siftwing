interface RobotsRule {
  type: 'allow' | 'disallow';
  path: string;
}

export class RobotsParser {
  private rules: RobotsRule[] = [];
  private crawlDelay: number | null = null;

  constructor(robotsTxt: string, userAgent = 'siftwing') {
    this.parse(robotsTxt,userAgent);
  }

  private parse(text: string,userAgent: string): void {
    const groups: {agents:string[];rules:RobotsRule[];delay:number|null}[]=[];
    let group={agents:[] as string[],rules:[] as RobotsRule[],delay:null as number|null};let directives=false;
    for(const raw of text.split('\n')){
      const line=raw.split('#')[0].trim(), agent=line.match(/^user-agent:\s*(.*)$/i);
      if(agent){if(directives){groups.push(group);group={agents:[],rules:[],delay:null};directives=false;}group.agents.push(agent[1].trim().toLowerCase());continue;}
      if(!group.agents.length)continue;
      const rule=line.match(/^(allow|disallow):\s*(.*)$/i);if(rule){directives=true;if(rule[2].trim())group.rules.push({type:rule[1].toLowerCase() as 'allow'|'disallow',path:rule[2].trim()});}
      const delay=line.match(/^crawl-delay:\s*(\d+(?:\.\d+)?)$/i);if(delay){directives=true;group.delay=Number(delay[1]);}
    }
    groups.push(group);const named=groups.filter(g=>g.agents.some(a=>a!=='*'&&userAgent.toLowerCase().includes(a)));
    for(const selected of named.length?named:groups.filter(g=>g.agents.includes('*'))){this.rules.push(...selected.rules);if(selected.delay!==null)this.crawlDelay=Math.max(this.crawlDelay??0,selected.delay);}
  }

  isAllowed(path: string): boolean {
    let bestMatch: RobotsRule | null = null;
    let bestLength = -1;

    for (const rule of this.rules) {
      const ending=rule.path.endsWith('$'),body=ending?rule.path.slice(0,-1):rule.path;
      const pattern='^'+body.split('*').map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*')+(ending?'$':'');
      const length=body.replace(/\*/g,'').length;
      if (new RegExp(pattern).test(path)) {
        if (length > bestLength || (length === bestLength && rule.type === 'allow')) {
          bestMatch = rule;
          bestLength = length;
        }
      }
    }

    if (!bestMatch) return true;
    return bestMatch.type === 'allow';
  }

  getCrawlDelay(): number | null {
    return this.crawlDelay;
  }
}
