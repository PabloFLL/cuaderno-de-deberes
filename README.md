# Pasa · Cuaderno de deberes

Web en español para pasar los deberes de una clase, alumno a alumno. Funciona sin instalación ni servicios externos de datos.

1. Pulsa **Crear clase**, pega un alumno por línea y escribe la primera tarea. La clase de ejemplo tiene datos ficticios y lleva un registro independiente.
2. Usa **← No** o **→ Sí** para responder. **Deshacer** recupera la última respuesta. En **Registro** puedes corregir cualquier marca o dejarla pendiente.
3. Pulsa **Nueva tarea** cada vez que asignes otros deberes a la clase. Cada tarea se asigna a todos los alumnos de esa clase.
4. Desde **Excel** puedes descargar la clase completa en formato XLSX. Con **Vincular un Excel** en Chrome o Edge de escritorio, elige un archivo dedicado a la clase. Cada respuesta actualiza ese archivo. Mantén el libro cerrado mientras pasas deberes. Si el navegador vuelve a pedir permiso, usa **Excel → Sincronizar**.

La nota es **10 × entregas con «Sí» ÷ tareas asignadas**. Tres entregas de cuatro tareas dan 7,5. Las respuestas pendientes se distinguen de las negativas en la web y quedan en blanco en el libro. La nota es provisional mientras quede alguna pendiente. Las columnas de resumen contienen fórmulas de Excel.

El navegador guarda las clases y las respuestas en este dispositivo y en la dirección web que uses. Borrar sus datos elimina el registro local. El archivo Excel vinculado se regenera desde la web y las ediciones hechas a mano en Excel no se importan.

## Abrir la web

Sirve la carpeta `dist` con cualquier servidor estático. Por ejemplo, desde este repositorio:

```sh
python -m http.server 8000 --directory dist
```

Abre `http://localhost:8000`. Para habilitar la vinculación a archivos al alojarla, usa HTTPS. El código fuente de la aplicación está en `dist`.
