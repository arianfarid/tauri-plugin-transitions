use tauri::{command, AppHandle, Runtime};

use crate::Result;
use crate::TransitionsExt;

#[command]
pub(crate) async fn platform<R: Runtime>(app: AppHandle<R>) -> Result<String> {
    Ok(app.transitions().platform())
}
