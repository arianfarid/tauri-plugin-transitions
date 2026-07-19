use tauri::{
  plugin::{Builder, TauriPlugin},
  Manager, Runtime,
};

#[cfg(desktop)]
mod desktop;
#[cfg(mobile)]
mod mobile;

mod commands;
mod error;

pub use error::{Error, Result};

#[cfg(desktop)]
use desktop::Transitions;
#[cfg(mobile)]
use mobile::Transitions;

/// Extensions to [`tauri::App`], [`tauri::AppHandle`] and [`tauri::Window`] to access the transitions APIs.
pub trait TransitionsExt<R: Runtime> {
  fn transitions(&self) -> &Transitions<R>;
}

impl<R: Runtime, T: Manager<R>> crate::TransitionsExt<R> for T {
  fn transitions(&self) -> &Transitions<R> {
    self.state::<Transitions<R>>().inner()
  }
}

pub(crate) fn current_platform() -> &'static str {
  #[cfg(target_os = "ios")]
  {
    "ios"
  }
  #[cfg(target_os = "android")]
  {
    "android"
  }
  #[cfg(not(any(target_os = "ios", target_os = "android")))]
  {
    "desktop"
  }
}

/// Initializes the plugin.
pub fn init<R: Runtime>() -> TauriPlugin<R> {
  Builder::new("transitions")
    .invoke_handler(tauri::generate_handler![commands::platform])
    .setup(|app, api| {
      #[cfg(mobile)]
      let transitions = mobile::init(app, api)?;
      #[cfg(desktop)]
      let transitions = desktop::init(app, api)?;
      app.manage(transitions);
      Ok(())
    })
    .build()
}
