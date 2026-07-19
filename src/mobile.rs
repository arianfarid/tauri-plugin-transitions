use serde::de::DeserializeOwned;
use tauri::{
  plugin::{PluginApi, PluginHandle},
  AppHandle, Runtime,
};

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_transitions);

// initializes the Kotlin or Swift plugin classes
pub fn init<R: Runtime, C: DeserializeOwned>(
  _app: &AppHandle<R>,
  api: PluginApi<R, C>,
) -> crate::Result<Transitions<R>> {
  #[cfg(target_os = "android")]
  let handle = api.register_android_plugin("com.plugin.transitions", "ExamplePlugin")?;
  #[cfg(target_os = "ios")]
  let handle = api.register_ios_plugin(init_plugin_transitions)?;
  Ok(Transitions(handle))
}

/// Access to the transitions APIs.
pub struct Transitions<R: Runtime>(#[allow(dead_code)] PluginHandle<R>);

impl<R: Runtime> Transitions<R> {
  pub fn platform(&self) -> String {
    crate::current_platform().to_string()
  }
}
