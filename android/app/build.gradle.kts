import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Your own key for the Play Store, see the README. Without it, builds are signed with the shared test key.
val keys = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "io.github.shishiracharjee.snakeludo"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.shishiracharjee.snakeludo"
        minSdk = 24
        targetSdk = 36
        versionCode = 4
        versionName = "1.3"
    }

    signingConfigs {
        // Not a secret: it only lets one test build install over another.
        getByName("debug") {
            storeFile = rootProject.file("test.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
        if (!keys.isEmpty) create("own") {
            storeFile = rootProject.file(keys.getProperty("storeFile"))
            storePassword = keys.getProperty("storePassword")
            keyAlias = keys.getProperty("keyAlias")
            keyPassword = keys.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("own") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { buildConfig = true }
}

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

// The game itself is the website's: its scripts, styles and fonts are copied in at build time, with the app's own page on top.
abstract class PackGame : DefaultTask() {
    @get:Inject abstract val files: FileSystemOperations
    @get:InputFiles @get:PathSensitive(PathSensitivity.RELATIVE) abstract val game: ConfigurableFileCollection
    @get:InputDirectory @get:PathSensitive(PathSensitivity.RELATIVE) abstract val page: DirectoryProperty
    @get:InputFiles @get:PathSensitive(PathSensitivity.RELATIVE) abstract val sounds: ConfigurableFileCollection
    @get:Internal abstract val root: DirectoryProperty
    @get:OutputDirectory abstract val out: DirectoryProperty

    @TaskAction fun pack() {
        files.sync {
            into(out)
            from(root) { include("js/**", "css/**", "fonts/**") }
            from(page)
            from(sounds) { into("sound") }
        }
    }
}

val site = rootProject.layout.projectDirectory.dir("..")
val packGame = tasks.register<PackGame>("packGame") {
    root.set(site)
    game.from(site.dir("js"), site.dir("css"), site.dir("fonts"))
    // Optional, see the README. -PnoTheme leaves the theme song out, for a copy that anyone can download.
    val noTheme = providers.gradleProperty("noTheme").isPresent
    sounds.from(rootProject.fileTree("music") { include("*.mp3"); if (noTheme) exclude("theme.mp3") })
    page.set(rootProject.layout.projectDirectory.dir("web"))
}
androidComponents.onVariants { it.sources.assets?.addGeneratedSourceDirectory(packGame, PackGame::out) }

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.webkit:webkit:1.14.0")
}
