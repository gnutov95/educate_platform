def invoke(event, context):
    failures = []
    for record in event["Records"]:
        if not record.get("body"):
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}
