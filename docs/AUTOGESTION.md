# Web y campus: preinscripción unificada

La web conserva su diseño y sus 20 fichas editoriales. Los botones Preinscribirme
abren el campus con el ID del curso. `src/data/enrollment.ts` contiene las
relaciones explícitas verificadas contra el catálogo público; no se relacionan
cursos por parecido de nombre. Los demás cursos del campus siguen disponibles
en su catálogo general.

Cada ficha consulta `https://campus.tucapacitacion.com/api/autogestion/catalogo`
sin credenciales para mostrar duración, matrícula y horarios habilitados. Si la
consulta falla, siguen disponibles el acceso al campus y WhatsApp. Las nuevas
fichas editoriales requieren su correspondiente ID en el mapa.

El campus recibe `autogestion=true&origen=web&curso=ID`. Valida el ID contra su
catálogo; un ID inexistente muestra el catálogo sin seleccionar otro curso.
El enlace de regreso tiene un destino fijo, no una URL aportada por el visitante.

Sin matrícula configurada o con valor cero, no se ofrece checkout. La solicitud
queda registrada para secretaría. Los horarios propuestos forman grupos con
mínimo de 10 confirmados; secretaría confirma inicio y comisión. Un pago aprobado
no equivale a una matrícula académica automática. La acreditación depende de la
verificación del servidor y del webhook de Mercado Pago.

## Publicación coordinada

1. Publicar primero el campus con selección de curso por URL y corrección de
   matrícula cero; conservar respaldo del frontend y módulo del servidor.
2. Publicar esta web estática en su sitio Netlify existente, conservando dominio,
   redirecciones y recursos. No cambiar DNS ni trasladar la base de datos.
3. Verificar desde un navegador la consulta pública y el paso web → campus →
   catálogo, sin crear solicitudes ni pagos reales.
4. Secretaría debe habilitar horarios y configurar importes reales antes de
   ofrecer pago. Los precios o cupos no se inventan desde la web.

Pruebas: `npm run check`, `npm run build`, `npm test` y, con preview en puerto
4322, `npm run test:browser`. Las API externas de las pruebas de navegador están
interceptadas con datos ficticios.
