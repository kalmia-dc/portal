// Keep a value listener alive until the transaction completes. A prior get()
// alone does not keep the Admin SDK's transaction cache populated.
export async function transactOnboardingAccess(reference, update) {
  let listener;
  try {
    await new Promise((resolve,reject)=>{
      listener=()=>resolve();
      reference.on('value',listener,reject);
    });
    return await reference.transaction(update);
  } finally {
    if(listener) reference.off('value',listener);
  }
}
