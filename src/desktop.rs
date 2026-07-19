use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

pub fn init<R: Runtime, C: DeserializeOwned>(
  app: &AppHandle<R>,
  _api: PluginApi<R, C>,
) -> crate::Result<Transitions<R>> {
  Ok(Transitions(app.clone()))
}

/// Access to the transitions APIs.
pub struct Transitions<R: Runtime>(#[allow(dead_code)] AppHandle<R>);

impl<R: Runtime> Transitions<R> {
  pub fn platform(&self) -> String {
    crate::current_platform().to_string()
  }
}
