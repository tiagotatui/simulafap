// Rota /api/foto?q=termo — busca fotos de uso livre no Wikimedia Commons.
// Devolve até 6 opções com miniatura, autor e licença, para a questão citar o crédito.

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });

const semTags = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 80);

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams.get('q') || '';
  const termo = q.trim().slice(0, 80);
  if (!termo) return json({ fotos: [] });
  const api = new URL('https://commons.wikimedia.org/w/api.php');
  const p = {
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '12',
    gsrsearch: `${termo} filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|size|extmetadata|mime', iiurlwidth: '800',
  };
  for (const [k, v] of Object.entries(p)) api.searchParams.set(k, v);
  let d;
  try {
    const r = await fetch(api, { headers: { 'User-Agent': 'GeradorSimulados/1.0 (Colegio Adventista do Parana; uso educacional)' } });
    if (!r.ok) return json({ fotos: [], erro: 'commons ' + r.status }, 502);
    d = await r.json();
  } catch (e) {
    return json({ fotos: [], erro: 'sem conexão com o Commons' }, 502);
  }
  const pages = Object.values((d && d.query && d.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const fotos = [];
  for (const pg of pages) {
    const ii = pg.imageinfo && pg.imageinfo[0];
    if (!ii || !/jpeg|png/.test(ii.mime || '') || !ii.thumburl) continue;
    if ((ii.width || 0) < 400) continue;
    const md = ii.extmetadata || {};
    const lic = semTags(md.LicenseShortName && md.LicenseShortName.value);
    if (!lic || /fair use|non-free/i.test(lic)) continue;
    fotos.push({
      thumb: ii.thumburl,
      w: ii.thumbwidth, h: ii.thumbheight,
      autor: semTags(md.Artist && md.Artist.value) || 'autor desconhecido',
      licenca: lic,
      pagina: ii.descriptionurl,
      titulo: semTags(pg.title).replace(/^File:/, ''),
    });
    if (fotos.length >= 6) break;
  }
  return json({ fotos });
}
