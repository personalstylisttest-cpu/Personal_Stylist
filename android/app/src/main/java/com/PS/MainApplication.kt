
package com.PS

import android.app.Application

import com.facebook.soloader.SoLoader

class MainApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        SoLoader.init(this, false)
        // Standard React Native initialization can be added here if needed
    }
}
