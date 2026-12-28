# Logo scelto da Salvo il 2026-12-28: Ciclope. Genera ciclope.svg (icona), figura.svg (senza fondo) e fondo.svg.
D='''<defs><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ea4a63"/><stop offset="1" stop-color="#a5152f"/></linearGradient>
<linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#3a1a24"/><stop offset="1" stop-color="#1c0c12"/></linearGradient>
<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffaf2"/><stop offset="1" stop-color="#f1e2cd"/></linearGradient>
<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a3142f"/><stop offset="1" stop-color="#7d0d22"/></linearGradient>
<filter id="s" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="12" stdDeviation="14" flood-color="#0c0407" flood-opacity=".5"/></filter>
<clipPath id="k"><rect x="142" y="142" width="228" height="228" rx="76"/></clipPath></defs>'''
F='<rect width="512" height="512" fill="url(#n)"/>'
G=('<rect x="84" y="84" width="344" height="344" rx="110" fill="url(#r)" filter="url(#s)"/><rect x="142" y="142" width="228" height="228" rx="76" fill="url(#c)"/>'
 '<g clip-path="url(#k)"><path d="M130 130H390V204Q256 172 122 204Z" fill="url(#p)"/><path d="M122 204Q256 172 390 204V218Q256 186 122 218Z" fill="#1f0d13" opacity=".12"/></g>'
 '<rect x="220" y="200" width="118" height="118" rx="40" fill="#1f0d13"/><circle cx="304" cy="234" r="17" fill="#fffaf2"/>')
for n,t in [('ciclope',F+G),('figura',G),('fondo',F)]:
    open(n+'.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{D}{t}</svg>')
