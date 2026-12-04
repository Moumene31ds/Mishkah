# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
-keepclassmembers class app.mishkah.spiritual.MainActivity$* {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class app.mishkah.spiritual.MishkahPrayerWidgetProvider { *; }
-keep class app.mishkah.spiritual.MishkahCompactWidgetProvider { *; }
-keep class app.mishkah.spiritual.MishkahAlarmReceiver { *; }
-keep class app.mishkah.spiritual.MishkahQuickTileService { *; }
-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile
