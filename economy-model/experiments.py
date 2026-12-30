"""Runs every check quoted in the write-up."""
from core import *
def yr(o,y0,n,after,fn): 
  m=o['t']>after; j=getattr(np,fn)(o[n][m]); return round(y0+o['t'][m][j],1),round(o[n][m][j],1)
def first(o,cond,after=0):
  j=np.where(cond&(o['t']>after))[0]; return o['t'][j[0]] if len(j) else np.inf
def at(o,n,t): return o[n][min(len(o['t'])-1,int(t*24))]
def ok70(o):
  return dict(inflation_climbs=o['pi'][int(14*24)]>4, rates_then_slump=first(o,o['r']>4,14.7)<first(o,o['y']<-1,14.7),
   slump_then_jobs=first(o,o['y']<-1,14.7)<first(o,o['u']>6,14.7)<np.inf, jobs_peak_before_inflation_beaten=o['t'][np.argmax(o['u'])]<first(o,o['pi']<4,15.5),
   inflation_beaten=at(o,'pi',21)<4, jobs_recover=at(o,'u',22)<6)
def ok08(o):
  pH=o['t'][np.argmax(o['H'])]; m=o['t']>8; pk=o['t'][m][np.argmax(o['u'][m])]
  return dict(houses_then_banks=pH<first(o,o['s']>1,5), banks_then_jobs=first(o,o['s']>1,5)<first(o,o['u']>5.75,5)<np.inf,
   lending_shrinks=o['borrow'].min()<-2, rate_near_floor=o['i'][m].min()<1, no_runaway_deflation=o['pi'].min()>-2, recovering=o['u'][-1]<o['u'][m].max()-.5)
def okjp(o):
  m=o['t']>6; t0=o['t'][np.argmax(o['H'])]
  return dict(slow_bank_pain=o['t'][m][np.argmax(o['s'][m])]-t0>5, long_slump=(o['y'][m]<-1).sum()/24>7, floor=o['i'][m].min()<.5, low_inflation=(abs(o['pi'][m])<1).sum()/24>8, no_runaway=o['pi'].min()>-2)
def show(nm,o,y0,a):
  m=o['t']>a
  print(f'{nm:30}',' '.join(f'{n}{f[3:]} {yr(o,y0,n,a,f)[0]:.1f}={yr(o,y0,n,a,f)[1]:.1f}' for n,f in (('H','argmax'),('s','argmax'),('y','argmin'),('u','argmax'),('pi','argmax'),('pi','argmin'),('i','argmax'),('i','argmin'))),'lost',round(-o['y'][m].sum()/24,1),'debt',round(o['G'][-1]))
CASES=(('70',c1965,ok70),('08',c2008,ok08),('jp',japan,okjp))
def keen(w,l,d,T=300,r=.03):
  """Keen's debt-cycle model with the example numbers in Grasselli & Costa Lima; needs scipy."""
  from scipy.integrate import solve_ivp
  al,be,de,nu=.025,.02,.01,3.; f0,f1=.04/(1-.04**2),.04**3/(1-.04**2)
  def F(t,x):
    w,l=np.exp(x[0]),1/(1+np.exp(-x[1])); d=x[2]; pi=1-w-r*d; ka=-.0065+np.exp(min(-5+20*pi,50)); g=ka/nu-de
    return [f1/(1-l)**2-f0-al,(g-al-be)/(1-l),d*(r-g)+ka-(1-w)]
  stop=lambda t,x:x[2]-20
  stop.terminal=True
  o=solve_ivp(F,(0,T),[np.log(w),np.log(l/(1-l)),d],method='LSODA',rtol=1e-8,atol=1e-9,events=stop,max_step=.1)
  return np.array([np.exp(o.y[0]),1/(1+np.exp(-o.y[1])),o.y[2]]).T,o.t[-1]
if __name__=='__main__':
  show('1965',c1965(),1965,14.7); show('1965 finance on (dn 40)',c1965(set_=dict(dn=40.)),1965,14.7); show('1965 no Volcker',c1965(False),1965,14.7)
  show('1965 trust never lost',c1965(shared=dict(vth=0.)),1965,14.7)
  for n,k in (('2008',{}),('no rescue',dict(rescue=False)),('finance off',dict(set_=dict(dn=0.))),('half debt',dict(set_=dict(dn=35.))),('no floor,no rescue',dict(rescue=False,shared=dict(floor=-20.)))): show('2008 '+n if n!='2008' else n,c2008(**k),1998,8)
  for n,k in (('Japan',{}),('rn=2 as US',dict(set_=dict(rn=2.))),('no packages',dict(rescue=False)),('US openness',dict(set_=dict(rec=2.))),('open+early recap 3',dict(set_=dict(rec=2.),early=3.)),('early recap 3 only',dict(early=3.))): show(n,japan(**k),1984,6)
  show('1929',c1929(),1922,7); show('1929 wages fall freely',c1929(shared=dict(stick=1.)),1922,7); show('1929 rescue',c1929(True),1922,7)
  show('2021',c2021(),2020,.5)
  show('2021 low trust',run(8,set_=dict(dn=70.,un=4.,rn=.5),init=dict(i=0.,th=.1),shocks=lambda t:dict(spend=5.*(1<t<2),oil=4.*(1.4<t<2.7)),policy=lambda t,x,p:0. if t<2.2 else taylor(x,p)),2020,.5)
  print('--- drop one rule'); 
  for n,sh in (('none',{}),('stick',dict(stick=1.)),('fear',dict(fear=0.)),('oil tax',dict(ox=0.)),('floor',dict(floor=-50.)),('trust dynamics',dict(vth=0.)),('trend chasing',dict(om=0.)),('bank spread',dict(sig=0.)),('debt spending',dict(c=0.))):
    print(f'{n:15}',{nm:[k for k,v in c(f(shared=sh)).items() if not v] for nm,f,c in CASES})
  rng=np.random.default_rng(0); vary=[k for k in SHARED if k!='floor']
  for w in (.2,.4):
    res={}
    for _ in range(300):
      sh={k:SHARED[k]*rng.uniform(1-w,1+w) for k in vary}
      for nm,f,c in CASES:
        r=c(f(shared=sh)); r['ALL']=all(r.values())
        for k,v in r.items(): res.setdefault(nm,{}).setdefault(k,[]).append(v)
    for nm in res: print('+-',w,nm,{k:round(100*np.mean(v)) for k,v in res[nm].items()})
  for st in ((.75,.9,.1),(.75,.75,.5),(.75,.9,3.)):
    o,T=keen(*st); print('Keen start',st,'ran',T,'yrs end',o[-1].round(2),'employment range last half',o[len(o)//2:,1].min().round(2),o[len(o)//2:,1].max().round(2))
  a,b=c2008(),run(22,set_=dict(dn=70.),shocks=lambda t:{},dt=1/96); print('steady state stays put',abs(b['y']).max())
