# Planilla de producción

## Envío automático por correo

El envío utiliza Web3Forms desde el navegador y una función de Vercel. Creá una clave en
[Web3Forms](https://web3forms.com/#start) para la dirección de destino y
configurala en Vercel como variable de entorno `WEB3FORMS_ACCESS_KEY`.
No guardes la clave en el repositorio. Después de agregarla, volvé a desplegar
el proyecto. La función entrega esta clave al navegador: es visible públicamente,
como requiere Web3Forms para el envío desde el navegador. Para reducir el spam,
consultá las opciones de protección de Web3Forms, como CAPTCHA y restricción
por dominio (esta última requiere un plan pago).

La función `/api/enviar` debe estar disponible para obtener la clave: abrir el HTML directamente o
servir solo archivos estáticos no ejecuta la función. Si el envío automático
falla, la página ofrece enviar el resultado desde una aplicación de correo.
