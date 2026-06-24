# Java Code Trainer

Una aplicación web estática para practicar y memorizar código Java.
Diseñada para funcionar directamente en **GitHub Pages** sin ningún backend.

## Características

- 🎨 **Syntax highlighting completo** para Java (palabras clave, strings, comentarios, métodos, clases, etc.)
- 📝 **Modo calco** — escribe encima del código guía semitransparente
- ✅ **Comparación en tiempo real** — verde = correcto, rojo = incorrecto
- 📊 **Estadísticas en vivo** — precisión, WPM, tiempo, progreso
- 🗂️ **Explorador de archivos** estilo VS Code
- ⌨️ **Atajos de teclado**: `Ctrl+G` (guía), `Ctrl+R` (reiniciar), `Ctrl+←/→` (navegar)

## Cómo usar

### 1. Clona el repositorio

```bash
git clone https://github.com/tu-usuario/java-trainer.git
cd java-trainer
```

### 2. Agrega tus archivos Java

Coloca tus archivos `.java` dentro de la carpeta `/code/`:

```
/code/
  Main.java
  MiClase.java
  OtraClase.java
  ...
```

### 3. Actualiza el manifest

Edita `code/manifest.json` para listar todos tus archivos:

```json
{
  "files": [
    "Main.java",
    "MiClase.java",
    "OtraClase.java"
  ]
}
```

### 4. Despliega en GitHub Pages

1. Ve a **Settings → Pages** en tu repositorio
2. Fuente: **Deploy from a branch**
3. Branch: `main`, carpeta: `/ (root)`
4. Guarda y espera unos minutos

Tu app estará en: `https://tu-usuario.github.io/java-trainer/`

### Uso local (sin servidor)

Para probar localmente necesitas un servidor HTTP simple:

```bash
# Python 3
python3 -m http.server 8000

# Node.js (npx)
npx serve .
```

Luego abre `http://localhost:8000`

## Estructura del proyecto

```
/
├── index.html          # Aplicación principal
├── css/
│   └── style.css       # Estilos (tema oscuro VS Code)
├── js/
│   ├── highlighter.js  # Tokenizador/resaltador de Java
│   ├── fileLoader.js   # Carga archivos desde /code/
│   ├── stats.js        # Estadísticas en tiempo real
│   └── app.js          # Lógica principal
├── code/
│   ├── manifest.json   # Lista de archivos Java
│   ├── Main.java       # Archivo de ejemplo
│   ├── Nodo.java
│   ├── Lista.java
│   └── Persona.java
└── README.md
```

## Tecnologías

- HTML5, CSS3, JavaScript vanilla
- Fuente: [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) (Google Fonts CDN)
- Sin frameworks, sin backend, sin base de datos

## Licencia

MIT
# java-trainer
