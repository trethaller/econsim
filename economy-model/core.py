"""SUPERSEDED by ../engine. Throwaway experiment, not game code. One small economy model; percent and years throughout.
SHARED never changes between cases. A case = starting conditions + shocks + policy + a few 'settings' (SETTINGS)."""
import numpy as np
SHARED = dict(
  a=1.0,        # 1 point on the real borrowing rate moves spending 1% in the long run
  vy=1.0,       # spending adjusts over ~1 year
  k=0.40,       # Phillips slope: 1% overheating adds 0.4 points of inflation above expected
  stick=0.2,    # wages are rarely cut: the slope fades to this share as expected inflation nears 0
  ox=0.5,       # a supply shock also taxes spending
  lam=1.0,      # expectations adjust over ~1 year
  vth=0.25,     # credibility is won or lost over ~4 years
  okun=0.5, vu=2.0,           # 1% of output ~ half a point of unemployment, ~6 months late
  vi=2.0, floor=0.0,          # central bank moves over ~6 months; rates can't go below 0
  eta=0.07, om=1.5, vh=0.5, ve=1.0, # house prices: rate sensitivity, trend chasing, speeds
  chi=0.5, c=0.5,             # borrowers move to the debt their collateral supports; half is spending
  q=0.12, kr=0.07, rho=0.5, sig=8.0, # loss rate on underwater debt, bank capital as share of loans, rebuild, spread
  gam=1.2,      # the spread hurts in proportion to how much the economy runs on debt
  fear=0.06)    # lenders also price in losses they can see coming
SETTINGS = dict(dn=0.0, rec=2.0, un=5.0, rn=2.0, T=2.0)  # dn = normal private debt (% GDP); 0 switches finance off
SER='y u pi pe th i r s H d K N borrow G'.split()
def run(years, set_={}, init={}, shocks=lambda t:{}, policy=None, shared={}, dt=1/24):
  p={**SHARED,**SETTINGS,**shared,**set_}; p['Kn']=p['kr']*p['dn']; n=int(years/dt); fin=p['dn']>0
  S=dict(y=0.,u=p['un'],pe=p['T'],th=1.,i=p['rn']+p['T'],H=1.,e=0.,d=p['dn'],K=p['Kn'],N=0.,G=40.); S.update(init)
  out={k:np.zeros(n) for k in SER}; tt=np.arange(n)*dt
  pol=policy or (lambda t,x,p: p['rn']+x['pi']+.5*(x['pi']-p['T'])+.5*x['y'])
  for j,t in enumerate(tt):
    z=dict(oil=0.,dem=0.,hope=0.,spend=0.,recap=0.); z.update(shocks(t))
    y,u,pe,th,i,H,e,d,K,N=[S[k] for k in 'y u pe th i H e d K N'.split()]
    k=p['k'] if y>0 else p['k']*(p['stick']+(1-p['stick'])*min(1,max(0,pe/2)))
    pi=pe+k*y+z['oil']
    under=max(0,d-p['dn']*H)                           # debt not covered by collateral
    s=p['sig']*min(1,max(0,1-(K-p['fear']*p['rec']*under)/p['Kn'])) if fin else 0.
    r=i-pe
    borrow=p['chi']*(p['dn']*H-d)                      # change in debt, % of GDP a year
    dH=0.
    if fin:
      want=np.exp(-p['eta']*(r+s-p['rn'])+p['om']*(e+z['hope']))
      dH=p['vh']*(want-H)
    loss=p['q']*under                     # underwater loans go bad
    if fin: loss=min(loss,d)
    it=max(p['floor'],pol(t,dict(y=y,pi=pi,u=u,pe=pe),p))
    for k,v in zip(SER,(y,u,pi,pe,th,i,r,s,H,d,K,N,borrow,S['G'])): out[k][j]=v
    near=1/(1+((pi-p['T'])/1.0)**2)               # trust fades as misses grow
    S['y']+=dt*p['vy']*(-p['a']*(r-p['rn']+p['gam']*p['dn']/100*s)+p['c']*borrow+z['dem']+z['spend']-p['ox']*z['oil']-y)
    S['u']+=dt*p['vu']*(p['un']-p['okun']*y-u)
    S['pe']+=dt*p['lam']*((1-th)*(pi-pe)+th*(p['T']-pe))
    S['th']+=dt*p['vth']*(near-th)
    S['i']+=dt*p['vi']*(it-i)
    if fin:
      S['H']+=dt*dH; S['e']+=dt*p['ve']*(dH/H-e)
      S['d']+=dt*(borrow-loss-d*(pi-p['T'])/100)       # losses are written off; surprise inflation erodes debt
      S['N']+=dt*(loss-p['rec']*N); S['K']+=dt*(p['rho']*(p['Kn']-K)-p['rec']*N+z['recap'])
      S['K']=max(S['K'],0.)
    S['G']+=dt*(z['spend']+z['recap']-.35*y+S['G']*(i-pi-2)/100)   # public debt: a readout, nothing reacts to it
  out['t']=tt; return out
def taylor(x,p,w=.5): return p['rn']+x['pi']+w*(x['pi']-p['T'])+.5*x['y']
# ---- cases: only starting conditions, shocks, policy, settings
def c1965(volcker=True,**kw):      # t=0 is 1965
  sh=lambda t: dict(dem=2.5*(1<t<14.75), oil=4.*(8.5<t<9.5)+4.*(14<t<15.5))
  def pol(t,x,p):
    if volcker and t>14.75: return taylor(x,p,1.0)
    return 1.5+0.8*x['pi']                             # too timid: real rate falls as inflation rises
  return run(25,shocks=sh,policy=pol,**kw)
def c2008(rescue=True,boom=.22,**kw):       # t=0 is 1998
  k=dict(set_=dict(dn=70.)); k['set_'].update(kw.pop('set_',{}))
  def sh(t):
    z=dict(hope=boom*(4<t<8.5))
    if rescue: z.update(recap=2.*(10.75<t<11.75), spend=2.*(11<t<13))   # bank rescue late 2008, stimulus 2009-10
    return z
  return run(22,shocks=sh,**k,**kw)
def japan(rescue=True,boom=.35,early=0.,**kw):      # t=0 is 1984
  k=dict(set_=dict(dn=100.,rec=.2,un=2.5,T=1.,rn=1.)); k['set_'].update(kw.pop('set_',{}))
  def sh(t):
    z=dict(hope=boom*(2<t<6.5))
    if rescue: z.update(spend=1.*(8.5<t<13)+1.*(14.5<t<17), recap=1.*(14.25<t<16.25)+early*(8<t<10))  # packages 1992-96, 1998-2000; banks 1998-2000
    return z
  return run(24,shocks=sh,**k,**kw)
# ---- two cases tried only after SHARED was frozen
def c1929(rescue=False,**kw):              # t=0 is 1922; stable prices, small safety net, no rescue
  k=dict(set_=dict(dn=100.,T=0.,un=4.)); k['set_'].update(kw.pop('set_',{}))
  return run(18,shocks=lambda t:dict(hope=.3*(3<t<7.75),recap=4.*(rescue and 8<t<10)),**k,**kw)
def c2021(finance=True,**kw):              # t=0 is 2020; reopening + stimulus + supply shock, bank moves late
  sh=lambda t: dict(spend=5.*(1<t<2),oil=4.*(1.4<t<2.7))
  pol=lambda t,x,p: 0. if t<2.2 else taylor(x,p)
  k=dict(set_=dict(dn=70.*finance,un=4.,rn=.5)); k['set_'].update(kw.pop('set_',{}))
  return run(8,shocks=sh,policy=pol,init=dict(i=0.),**k,**kw)
