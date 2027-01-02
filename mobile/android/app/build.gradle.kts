import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Assinatura de publicação: android/key.properties, que o .gitignore deixa fora do repositório.
// Passo a passo em mobile/README.md.
val assinatura = rootProject.file("key.properties").takeIf { it.exists() }?.let { arquivo ->
    Properties().apply { arquivo.inputStream().use { load(it) } }
}

android {
    namespace = "io.github.higorfs295.painel"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "io.github.higorfs295.painel"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // vêm de `version` no pubspec.yaml
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (assinatura != null) {
            create("publicacao") {
                storeFile = rootProject.file(assinatura.getProperty("storeFile"))
                storePassword = assinatura.getProperty("storePassword")
                keyAlias = assinatura.getProperty("keyAlias")
                keyPassword = assinatura.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            // sem a chave, assina como depuração: instala no aparelho para testar, mas a loja recusa
            signingConfig = signingConfigs.getByName(if (assinatura != null) "publicacao" else "debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
