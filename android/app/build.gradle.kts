import java.io.InputStreamReader
import java.nio.charset.StandardCharsets
import java.util.Properties

plugins {
    id("com.android.application")
}

val twa = Properties().apply {
    // UTF-8 so the Korean launcher name in twa.properties is not read as Latin-1.
    InputStreamReader(rootProject.file("twa.properties").inputStream(), StandardCharsets.UTF_8).use { load(it) }
}
fun twa(key: String): String = twa.getProperty(key) ?: error("android/twa.properties is missing $key")

val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties().apply {
    if (keystorePropsFile.exists()) {
        keystorePropsFile.inputStream().use { load(it) }
    }
}

android {
    namespace = "kr.co.entincode.abyssgate"
    compileSdk = 36

    defaultConfig {
        // Package name lives only in android/twa.properties.
        applicationId = twa("applicationId")
        minSdk = 26
        targetSdk = 35
        versionCode = twa("versionCode").toInt()
        versionName = twa("versionName")
        resValue("string", "app_name", twa("appName"))
        resValue("color", "themeColor", twa("themeColor"))
        resValue("color", "backgroundColor", twa("backgroundColor"))
        resValue("color", "navigationColor", twa("themeColor"))
    }

    flavorDimensions += listOf("market", "host")
    productFlavors {
        create("play") {
            dimension = "market"
            manifestPlaceholders["marketName"] = "play"
            buildConfigField("String", "MARKET", "\"play\"")
        }
        create("onestore") {
            dimension = "market"
            // Same id until ONE store needs to sit beside Play on one phone.
            // applicationIdSuffix = ".onestore"
            manifestPlaceholders["marketName"] = "onestore"
            buildConfigField("String", "MARKET", "\"onestore\"")
        }
        create("staging") {
            dimension = "host"
            val host = twa("stagingHost")
            manifestPlaceholders["hostName"] = host
            manifestPlaceholders["defaultUrl"] = "https://$host/"
            buildConfigField("String", "SITE_HOST", "\"$host\"")
        }
        create("production") {
            dimension = "host"
            val host = twa("productionHost")
            manifestPlaceholders["hostName"] = host
            manifestPlaceholders["defaultUrl"] = "https://$host/"
            buildConfigField("String", "SITE_HOST", "\"$host\"")
        }
    }

    signingConfigs {
        create("test") {
            if (keystorePropsFile.exists()) {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
            if (!keystorePropsFile.exists()) {
                throw GradleException(
                    "Refusing to build a release APK without android/keystore.properties. " +
                        "The test keystore is not in git. See android/README.md.",
                )
            }
            signingConfig = signingConfigs.getByName("test")
        }
        debug {
            // Debug installs use the machine debug key and will not match assetlinks.
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
    implementation("androidx.browser:browser:1.10.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
}
