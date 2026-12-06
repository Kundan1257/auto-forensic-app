package com.autoforensic.triage;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

import java.util.Locale;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isExternalPaymentUrl(url)) {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                    return true;
                }
                return super.shouldOverrideUrlLoading(view, request);
            }
        });

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                        != PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                        != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                    this,
                    new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO},
                    1001);
        }
    }

    private boolean isExternalPaymentUrl(Uri url) {
        String scheme = url.getScheme();
        if (scheme != null
                && (scheme.equalsIgnoreCase("upi")
                        || scheme.equalsIgnoreCase("tez")
                        || scheme.equalsIgnoreCase("phonepe")
                        || scheme.equalsIgnoreCase("paytmmp"))) {
            return true;
        }

        String host = url.getHost();
        if (host == null) {
            return false;
        }
        host = host.toLowerCase(Locale.ROOT);
        return isDomainOrSubdomain(host, "rzp.io")
                || isDomainOrSubdomain(host, "razorpay.com");
    }

    private boolean isDomainOrSubdomain(String host, String domain) {
        return host.equals(domain) || host.endsWith("." + domain);
    }
}
