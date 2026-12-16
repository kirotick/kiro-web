# Original flat-geometry portraits for KIRO's six country pages (style: flat planes, long neck, halftone grain).
import sys
INK = '#24160F'
def hair_svg(style, col):
    if style == 'crop':
        return f'<path d="M256 262 C250 175 310 150 400 150 C490 150 552 175 546 262 C530 220 480 205 400 205 C320 205 270 220 256 262 Z" fill="{col}"/>'
    if style == 'flattop':
        return f'<path d="M258 270 L262 160 Q264 140 290 138 L512 138 Q536 140 538 160 L542 270 C520 228 470 215 400 215 C330 215 280 228 258 270 Z" fill="{col}"/>'
    if style == 'long':
        return (f'<path d="M230 300 C215 170 300 128 400 128 C500 128 585 170 570 300 L585 560 L520 560 L535 270 C500 215 300 215 265 270 L280 560 L215 560 Z" fill="{col}"/>'
                f'<path d="M262 270 C300 190 380 175 430 180 C380 200 330 230 300 290 Z" fill="{col}"/>')
    if style == 'curly':
        circles = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{col}"/>' for x, y, r in [(270,250,52),(310,185,58),(400,160,64),(490,185,58),(530,250,52),(250,320,40),(550,320,40),(355,165,50),(445,165,50)])
        return circles
    if style == 'bob':
        return (f'<path d="M238 400 C215 190 300 135 400 135 C500 135 585 190 562 400 L520 400 L532 260 C500 215 300 215 268 260 L280 400 Z" fill="{col}"/>'
                f'<path d="M265 262 C320 200 470 195 535 262 C470 235 400 236 330 250 Z" fill="{col}"/>')
    if style == 'beanie':
        return (f'<path d="M252 265 C250 160 320 120 400 120 C480 120 550 160 548 265 Z" fill="{col}"/>'
                f'<rect x="244" y="240" width="312" height="44" rx="14" fill="#F3E9D8"/><circle cx="400" cy="112" r="26" fill="#F3E9D8"/>'
                f'<g stroke="rgba(0,0,0,.18)" stroke-width="5">' + ''.join(f'<line x1="{x}" y1="140" x2="{x}" y2="240"/>' for x in range(290, 520, 30)) + '</g>')
    if style == 'chef':
        return (f'<path d="M262 262 C262 220 320 205 400 205 C480 205 538 220 538 262 C520 240 470 232 400 232 C330 232 280 240 262 262 Z" fill="{col}"/>'
                '<path d="M282 218 L290 120 C250 110 250 50 300 48 C315 10 380 5 400 35 C425 5 490 15 495 50 C545 50 550 110 510 120 L518 218 Z" fill="#FFFFFF"/>'
                '<rect x="282" y="190" width="236" height="36" fill="#EDE6DA"/>')
    return ''

def portrait(o):
    skin, shade, light = o['skin'], o['shade'], o['light']
    bg, jacket, jacket2, shirt = o['bg'], o['jacket'], o['jacket2'], o['shirt']
    p = []
    p.append(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 900" width="800" height="900">
<defs>
  <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="{INK}" opacity=".16"/></pattern>
  <pattern id="dotsD" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.9" fill="{INK}" opacity=".42"/></pattern>
  <clipPath id="face"><path d="M260 250 Q260 168 400 168 Q540 168 540 250 L540 360 Q540 432 470 464 Q400 492 330 464 Q260 432 260 360 Z"/></clipPath>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
</defs>
<rect width="800" height="900" fill="{bg}"/>
<rect width="800" height="900" fill="url(#dots)"/>''')
    if o['hair'] in ('long', 'bob'): p.append(hair_svg(o['hair'], o['hairc']))
    # jacket + shirt + neck
    p.append(f'<polygon points="40,900 400,560 760,900" fill="{jacket}"/>')
    p.append(f'<polygon points="400,560 760,900 400,900" fill="{jacket2}"/>')
    p.append(f'<polygon points="350,640 450,640 480,900 320,900" fill="{shirt}"/>')
    p.append(f'<rect x="355" y="420" width="90" height="240" fill="{skin}"/>')
    p.append(f'<rect x="400" y="420" width="45" height="240" fill="{light}" opacity=".55"/>')
    p.append(f'<path d="M355 450 L445 450 L445 520 Q400 545 355 520 Z" fill="{shade}"/><path d="M355 450 L445 450 L445 520 Q400 545 355 520 Z" fill="url(#dotsD)"/>')
    p.append(f'<polygon points="355,640 445,640 400,700" fill="{skin}"/><polygon points="400,640 445,640 400,700" fill="{light}" opacity=".55"/>')
    # ears
    for x in (252, 548):
        p.append(f'<ellipse cx="{x}" cy="318" rx="30" ry="42" fill="{skin}"/><ellipse cx="{x}" cy="318" rx="13" ry="22" fill="{shade}"/>')
    if o.get('earring'):
        for x in (248, 552): p.append(f'<circle cx="{x}" cy="372" r="{o["earring"][1]}" fill="none" stroke="{o["earring"][0]}" stroke-width="7"/>' if o['earring'][2] == 'hoop' else f'<circle cx="{x}" cy="366" r="8" fill="{o["earring"][0]}"/>')
    # head with flat light plane and shadow plane
    p.append(f'<g clip-path="url(#face)"><rect x="240" y="150" width="320" height="360" fill="{skin}"/><rect x="400" y="150" width="160" height="360" fill="{light}" opacity=".6"/>'
             f'<path d="M240 420 Q400 520 560 420 L560 520 L240 520 Z" fill="{shade}" opacity=".7"/></g>')
    # beard / stubble
    if o.get('beard') == 'goatee':
        p.append(f'<path d="M352 418 Q400 405 448 418 L440 470 Q400 492 360 470 Z" fill="{o["hairc"]}"/>')
    if o.get('beard') == 'full':
        p.append(f'<g clip-path="url(#face)"><path d="M260 340 Q270 430 330 464 Q400 500 470 464 Q530 430 540 340 L520 340 Q505 420 400 430 Q295 420 280 340 Z" fill="{o["hairc"]}"/></g>')
    if o.get('beard') == 'stubble':
        p.append(f'<g clip-path="url(#face)"><path d="M270 360 Q300 470 400 485 Q500 470 530 360 Q500 440 400 445 Q300 440 270 360 Z" fill="url(#dotsD)"/></g>')
    if o.get('moustache'):
        p.append(f'<path d="M345 392 Q400 368 455 392 Q440 408 400 398 Q360 408 345 392 Z" fill="{o["hairc"]}"/>')
    # brows, closed happy eyes, nose, smile
    for x in (335, 465):
        p.append(f'<rect x="{x-34}" y="262" width="68" height="12" rx="6" fill="{o["hairc"] if o["hair"]!="chef" else INK}"/>')
        p.append(f'<path d="M{x-26} 312 Q{x} 296 {x+26} 312" fill="none" stroke="{INK}" stroke-width="7" stroke-linecap="round"/>')
    if o.get('glasses'):
        for x in (335, 465): p.append(f'<circle cx="{x}" cy="310" r="44" fill="rgba(255,255,255,.12)" stroke="{INK}" stroke-width="7"/>')
        p.append(f'<path d="M379 306 Q400 296 421 306" fill="none" stroke="{INK}" stroke-width="7"/>')
    p.append(f'<path d="M388 320 L378 365 Q400 380 422 365 L412 320 Z" fill="{shade}"/><ellipse cx="404" cy="360" rx="18" ry="12" fill="{light}"/>')
    p.append(f'<path d="M352 404 Q400 450 448 404 Q400 418 352 404 Z" fill="#FFFFFF" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>')
    p.append(f'<path d="M370 428 Q400 444 430 428" fill="none" stroke="{o.get("lip", "#C9604A")}" stroke-width="8" stroke-linecap="round"/>')
    if o['hair'] not in ('long', 'bob'): p.append(hair_svg(o['hair'], o['hairc']))
    else:
        # fringe over forehead
        p.append(f'<path d="M262 268 C300 190 500 180 538 268 C480 225 330 222 262 268 Z" fill="{o["hairc"]}"/>')
    # billing prop, floating at the right
    kind, lines, total, stamp = o['prop']
    if kind == 'receipt':
        rows = ''.join(f'<text x="22" y="{70+i*30}" font-size="20">{a}</text><text x="178" y="{70+i*30}" font-size="20" text-anchor="end">{b}</text>' for i, (a, b) in enumerate(lines))
        p.append(f'''<g transform="translate(575 470) rotate(9)" font-family="Courier New, monospace" font-weight="700" fill="{INK}">
  <path d="M0 0 H200 V260 L188 272 L176 260 L164 272 L152 260 L140 272 L128 260 L116 272 L104 260 L92 272 L80 260 L68 272 L56 260 L44 272 L32 260 L20 272 L8 260 L0 268 Z" fill="#FFFDF6" stroke="{INK}" stroke-width="5"/>
  <text x="100" y="36" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="26" fill="#B81104">KIRO</text>
  {rows}
  <line x1="18" x2="182" y1="{70+len(lines)*30-14}" y2="{70+len(lines)*30-14}" stroke="{INK}" stroke-width="3" stroke-dasharray="7 5"/>
  <text x="22" y="{70+len(lines)*30+18}" font-family="Arial, sans-serif" font-weight="900" font-size="24">Total</text>
  <text x="178" y="{70+len(lines)*30+18}" text-anchor="end" font-family="Arial, sans-serif" font-weight="900" font-size="24">{total}</text>
  <g transform="translate(100 222) rotate(-12)"><rect x="-56" y="-22" width="112" height="44" rx="7" fill="none" stroke="#2E9E5B" stroke-width="5"/><text y="12" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="26" fill="#2E9E5B">{stamp}</text></g>
</g>''')
    else:  # card terminal
        p.append(f'''<g transform="translate(590 470) rotate(8)">
  <rect width="170" height="290" rx="26" fill="{INK}"/><rect x="0" y="0" width="85" height="290" rx="26" fill="#3A2A20"/>
  <rect x="18" y="22" width="134" height="104" rx="10" fill="#E9F7EF"/>
  <text x="85" y="58" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="26" fill="{INK}">{total}</text>
  <text x="85" y="94" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="17" fill="#1F8A4C">{stamp}</text>
  <text x="85" y="114" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="13" fill="{INK}">KIRO</text>
  {''.join(f'<rect x="{22+c*44}" y="{146+r*34}" width="36" height="24" rx="6" fill="#F3E9D8"/>' for r in range(4) for c in range(3))}
</g>''')
    p.append('<rect width="800" height="900" filter="url(#grain)" fill="#000" opacity=".9"/>')
    p.append('</svg>')
    return '\n'.join(p)

PEOPLE = {
  'india': dict(bg='#F5B335', skin='#B9734B', shade='#8E5233', light='#D9966B', hair='chef', hairc='#1E1410', moustache=True, jacket='#FFFFFF', jacket2='#E6E0D6', shirt='#B81104',
                prop=('receipt', [('Dosa x2', '180'), ('Chai x3', '90')], '₹270', 'PAID')),
  'uae': dict(bg='#4CC3B6', skin='#C98A5E', shade='#9C6640', light='#E3A97C', hair='long', hairc='#1C120D', earring=('#FFD23F', 18, 'hoop'), jacket='#5B4BB7', jacket2='#44378F', shirt='#F3E9D8', lip='#A9473A',
                prop=('terminal', [], 'AED 48.00', 'APPROVED')),
  'uk': dict(bg='#A79FF2', skin='#F0C3A0', shade='#D49A76', light='#FBD9BE', hair='flattop', hairc='#B4562A', beard='full', glasses=True, jacket='#1F6F64', jacket2='#16564D', shirt='#FBF4E6',
                prop=('receipt', [('Chips x2', '9.50'), ('Tea x2', '2.90')], '£12.40', 'VAT')),
  'usa': dict(bg='#F4917F', skin='#7A4A2E', shade='#5A3420', light='#9A6242', hair='curly', hairc='#1A110C', earring=('#FFD23F', 16, 'hoop'), jacket='#1D3FD6', jacket2='#142EA3', shirt='#FFFFFF', lip='#7A2E24',
                prop=('receipt', [('Burger', '12.00'), ('Shake', '5.25'), ('Tax', '1.50')], '$18.75', 'PAID')),
  'canada': dict(bg='#8FD18F', skin='#E9B48C', shade='#C88D66', light='#F6CDA9', hair='beanie', hairc='#B81104', beard='stubble', jacket='#2A1B14', jacket2='#1A110C', shirt='#F5B335',
                prop=('terminal', [], 'CA$6.25', 'APPROVED')),
  'australia': dict(bg='#7FC4F0', skin='#F2C6A4', shade='#D7A07C', light='#FCDCC2', hair='bob', hairc='#E8B84A', earring=('#FFFFFF', 0, 'stud'), jacket='#E8622C', jacket2='#C14C1D', shirt='#FBF4E6',
                prop=('terminal', [], 'A$9.50', 'APPROVED')),
}
for k, v in PEOPLE.items():
    open(f'/home/claude/art/people/{k}.svg', 'w').write(portrait(v))
print('ok')
