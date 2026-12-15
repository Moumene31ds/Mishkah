package app.mishkah.spiritual;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/**
 * Native Android 14/15/16 Quick Settings Tile displaying the next prayer time
 * and launching Mishkah directly from the system Quick Settings shade.
 */
public class MishkahQuickTileService extends TileService {

    @Override
    public void onTileAdded() {
        super.onTileAdded();
        updateTileState();
    }

    @Override
    public void onStartListening() {
        super.onStartListening();
        updateTileState();
    }

    private void updateTileState() {
        Tile tile = getQsTile();
        if (tile == null) return;

        SharedPreferences prefs = getSharedPreferences(
            MishkahPrayerWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        MishkahPrayerWidgetProvider.ActivePrayerState active =
            MishkahPrayerWidgetProvider.resolveActivePrayer(prefs);

        tile.setIcon(Icon.createWithResource(this, R.drawable.ic_qs_mishkah));
        if (active.nextEpochMs > System.currentTimeMillis() && !active.nextName.isEmpty() && !active.nextTime.isEmpty()) {
            tile.setLabel(active.nextName + " · " + active.nextTime);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                tile.setSubtitle(active.city);
            }
            tile.setState(Tile.STATE_ACTIVE);
        } else {
            tile.setLabel(getString(R.string.qs_tile_label));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                tile.setSubtitle(getString(R.string.shortcut_quran_short));
            }
            tile.setState(Tile.STATE_INACTIVE);
        }
        tile.updateTile();
    }

    @Override
    public void onClick() {
        super.onClick();
        final Intent intent = new Intent(this, MainActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.setData(Uri.parse("mishkah://open?sheet=none"));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        MainActivity.markInternalTrustedIntent(this, intent);

        Runnable launchAction = () -> launchActivitySafely(intent);
        try {
            if (isLocked()) {
                unlockAndRun(launchAction);
            } else {
                launchAction.run();
            }
        } catch (Throwable ignored) {
            // Safe fallback if system UI rejects tile launch
        }
    }

    private void launchActivitySafely(Intent intent) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                PendingIntent pendingIntent = PendingIntent.getActivity(
                    this,
                    402,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                startActivityAndCollapse(pendingIntent);
            } else {
                launchLegacy(intent);
            }
        } catch (Throwable ignored) {
            // Safe fallback if startActivityAndCollapse fails
        }
    }

    @SuppressWarnings("deprecation")
    private void launchLegacy(Intent intent) {
        startActivityAndCollapse(intent);
    }
}
