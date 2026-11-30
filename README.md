# Pasa · Cuaderno de deberes

Web en español para pasar los deberes de una clase, alumno a alumno. Funciona en el navegador y ofrece una cuenta para sincronizar las clases entre dispositivos.

1. Pulsa **Crear clase**, pega un alumno por línea y escribe la primera tarea. La clase de ejemplo tiene datos ficticios y lleva un registro independiente.
2. Usa **← No** o **→ Sí** para responder. **Deshacer** recupera la última respuesta. En **Registro** puedes corregir cualquier marca o dejarla pendiente.
3. Pulsa **Nueva tarea** cada vez que asignes otros deberes a la clase. Cada tarea se asigna a todos los alumnos de esa clase.
4. Desde **Excel** puedes descargar la clase completa en formato XLSX. Con **Vincular un Excel** en Chrome o Edge de escritorio, elige un archivo dedicado a la clase. Cada respuesta actualiza ese archivo. Mantén el libro cerrado mientras pasas deberes. Si el navegador vuelve a pedir permiso, usa **Excel → Sincronizar**.

Puedes cambiar la disposición de cada clase desde **Orden de clase**. Usa las flechas para subir o bajar a un alumno, o elige su posición en la lista. Al guardar, el repaso, el registro y el Excel siguen ese orden. Las respuestas se conservan y la siguiente tarjeta será la primera pendiente en la nueva lista.

La nota es **10 × entregas con «Sí» ÷ tareas asignadas**. Tres entregas de cuatro tareas dan 7,5. Las respuestas pendientes se distinguen de las negativas en la web y quedan en blanco en el libro. La nota es provisional mientras quede alguna pendiente. Las columnas de resumen contienen fórmulas de Excel.

## Usar la misma cuenta en varios dispositivos

En **Entrar → Crear cuenta** puedes registrarte con correo y contraseña. La confirmación del correo permite acceder después desde el móvil y el ordenador. El envío de correos usa el servicio de Supabase reservado a las direcciones autorizadas del proyecto.

Al iniciar sesión, las clases y las respuestas se guardan en la cuenta. La web actualiza el cuaderno al abrirlo, al volver a la pestaña y cada 30 segundos mientras esté visible. Para registrar cambios en la cuenta se necesita conexión.

Para llevar clases que ya tenías guardadas a la cuenta, abre cada navegador donde las creaste y usa **Mi cuenta → Importar clases de este navegador**. La importación añade clases por su identificador y conserva el progreso de las que ya están en la cuenta. Los archivos Excel se vinculan por separado en cada navegador.

Si trabajas sin cuenta, el navegador guarda las clases y las respuestas en ese dispositivo. Borrar sus datos elimina el registro local. El archivo Excel vinculado se regenera desde la web y las ediciones hechas a mano en Excel no se importan.

## Abrir la web

Sirve la carpeta `dist` con cualquier servidor estático. Por ejemplo, desde este repositorio:

```sh
python -m http.server 8000 --directory dist
```

Abre `http://localhost:8000`. Para habilitar la vinculación a archivos al alojarla, usa HTTPS. El código fuente de la aplicación está en `dist`.

El esquema de Supabase está en `backend/cuadernos.sql`. La base de datos comprueba que la cuenta autenticada sea propietaria de cada fila a la que accede. Para desplegar con otro proyecto, configura la URL de la web como **Site URL** en Supabase Auth y sustituye la URL y la clave publicable en `dist/account-config.js`.
