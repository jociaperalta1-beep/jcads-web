/* ============================================================
   JC Juegos — anuncios Adsterra (display). Mismas unidades que jcads.net/surveybingo (sitio 6168544).

   Reglas (no cambiar sin revisar políticas):
   - NUNCA durante la partida. Solo en la tienda, en menús del juego y en la pantalla entre niveles.
   - Los anuncios se muestran solo a jugadores gratis (el servidor manda ads:false tras la primera compra aprobada).
   - "Pausa con bonus": muestra un banner durante una cuenta regresiva y da monedas del juego por ESPERAR,
     nunca por hacer clic. Si Adsterra lo objeta, poner rewardBreak:false (el botón desaparece).
   - Sin popunder, social bar ni redirecciones.
   enabled:false apaga todo.
   ============================================================ */
const banner = (key, width, height) => ({
  width, height,
  html: `<script>atOptions={'key':'${key}','format':'iframe','height':${height},'width':${width},'params':{}};<\/script>` +
        `<script data-cfasync="false" src="https://bicea.org/22/${key}"><\/script>`,
});

export const ADS_CONFIG = {
  enabled: true,
  rewardBreak: false,   // apagado 2027-01-01 (aprobado por el admin): sin "pausa con bonus"
  desktopMinWidth: 768,
  units: {
    leader: banner("56a1ae7b9186b18ea30666ce3588bfab", 728, 90),   // Adsterra 728x90 · ID 33238964
    mobile: banner("129cd9296bfc753546840da50fd7bb62", 320, 50),   // Adsterra 320x50 · ID 33238951
    rect:   banner("c3e46f760b9df55255bd62d141d34c2c", 300, 250),  // Adsterra 300x250 · ID 32045790
  },
  // Adsterra Native Banner · ID 33238963
  native: { id: "a60e31530184fdb7a60f6fbc4df929f6", src: "https://bicea.org/21/a60e31530184fdb7a60f6fbc4df929f6" },
};
