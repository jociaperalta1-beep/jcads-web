/* ============================================================
   Survey Bingo JC — anuncios Adsterra (display, sin recompensa)

   Reglas (no cambiar sin revisar políticas):
   - Los anuncios NUNCA dan monedas ni estrellas. Nada de "mirá anuncios para ganar".
   - Sin popunder, social bar, intersticiales ni recompensados.
   - Nunca dentro ni al lado del muro de encuestas (pestaña Encuestas) ni cerca del botón Retirar (Billetera).
   - Nada de anuncios en admin.html, privacidad.html ni terminos.html.

   Lugares:
   - top:    arriba, debajo del encabezado. 728x90 en escritorio (>=768px) / 320x50 en celular. Solo uno se muestra.
   - bingo:  300x250 debajo del cartón de bingo (pestaña Bingo), separado de los botones.
   - native: Native Banner en la pantalla de inicio (debajo del formulario de acceso) y en ayuda.html (después de las preguntas).
   enabled:false apaga todo.
   ============================================================ */
const banner = (key, width, height) => ({
  width, height,
  html: `<script>atOptions={'key':'${key}','format':'iframe','height':${height},'width':${width},'params':{}};<\/script>` +
        `<script data-cfasync="false" src="https://bicea.org/22/${key}"><\/script>`,
});

export const ADS_CONFIG = {
  enabled: true,
  desktopMinWidth: 768,
  units: {
    top_desktop: banner("56a1ae7b9186b18ea30666ce3588bfab", 728, 90),   // Adsterra 728x90 · ID 33238964
    top_mobile:  banner("129cd9296bfc753546840da50fd7bb62", 320, 50),   // Adsterra 320x50 · ID 33238951
    bingo:       banner("c3e46f760b9df55255bd62d141d34c2c", 300, 250),  // Adsterra 300x250 · ID 32045790
  },
  // Adsterra Native Banner · ID 33238963
  native: { id: "a60e31530184fdb7a60f6fbc4df929f6", src: "https://bicea.org/21/a60e31530184fdb7a60f6fbc4df929f6" },
};
